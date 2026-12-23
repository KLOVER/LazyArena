const firebaseConfig={apiKey:"AIzaSyAAkjXAyT787Z11IylmmBCZvSLvtuPaURo",authDomain:"lazyarena-f2ffb.firebaseapp.com",projectId:"lazyarena-f2ffb",storageBucket:"lazyarena-f2ffb.firebasestorage.app",messagingSenderId:"560907524337",appId:"1:560907524337:web:75ce00037711666f3fb150",measurementId:"G-VQFP7R2F1J"};
const $=id=>document.getElementById(id);
let db=null;
const MEDKIT_INTERVAL=25000,PRESENT_INTERVAL=180000,AudioContext=window.AudioContext||window.webkitAudioContext,ARENA_W=3000,ARENA_H=3000;
const canvas=$('gameCanvas'),ctx=canvas.getContext('2d'),wrapper=$('game-area');
let audioCtx=null,bgmInterval=null,sadBgmInterval=null,deepBgmInterval=null;
let appState='MENU',wave=1,kills=0,luckKills=0,runStartTime=0,loadingWithSaveObject=false;
let localPB=JSON.parse(localStorage.getItem('lazyPB'))||{wave:0,kills:0,time:0};
let isRunTainted=false;
let enemies=[],particles=[],damageTexts=[],medkits=[],presents=[],orbs=[],slashes=[],lightnings=[],missiles=[],shotCards=[],starBolts=[],mapObjects=[],grassTufts=[],playerTrail=[],snowflakes=[],windStreaks=[],shockwaves=[],chromebookDrops=[],smokePuffs=[],reindeerBombs=[],nutcrackerSoldiers=[];
let playerInventory={},player2Inventory={};
let cam={x:0,y:0},targetCam={x:0,y:0},cam2={x:0,y:0},targetCam2={x:0,y:0};
let screenShake=0,touch={active:false,id:null,sx:0,sy:0,cx:0,cy:0},moveVec={x:0,y:0},moveVecP2={x:0,y:0};
let notifTimer=null,adminChatTimer=null,lastMedkitTime=0,lastPresentTime=0,frameCount=0,shattered=false,combo=0,comboTimer=0,gpCooldown=0;
let coopMode=false,isDynamicSplit=false,p1Drafted=false,p2Drafted=false,isLuckyDraft=false,luckyReturnState='PLAY';
let villageMode=false,villageHealth=1500,villageMaxHealth=1500,villageCoins=0,villageCoinMultiplier=1,villageWaveStartHealth=1500,villagePerkLevels={};
const villageCenter={x:ARENA_W/2,y:ARENA_H/2};
let adminWeather=false,isSpawning=false,zombiesToSpawn=0,spawnTimer=0;
let mochadaCutscene={active:false,timer:0,owner:0,cuts:[]};
let admin={unlocked:false,sessionVerified:false,god:false,overclock:false};

const patchNotesHistory=[
{ver:"V2.3 • CHRISTMAS BLOWOUT (Latest)",latest:true,items:["🏘️ NEW GAME MODE: Protect The Village — defend the Christmas Village for 50 waves","🪙 Earn coins from zombie kills and buy perks after EVERY wave","❄️ New full-map Christmas Village blizzard environment","🍬 Candy Cane Sword enchantment, Nutcracker Army & Rudolph's Revenge","🎵 Added looping Christmas Blowout MP3 soundtrack"]},
{ver:"V2.2.1 • ACE & Balance Update",latest:false,items:["♠️ Fixed & Buffed ACE Exotic Card (0.5% chance in Luck Burst, faster & stronger thrown cards, higher damage)","🌠 Added 3 New Exotic Cards in Luck Burst & Exotic Pool: Starfall, Absolute Zero & Phantom Tempo","🛠️ Fixed bug where zombies vanished when all players turned invisible with Whisper","🗡️ Extended & upgraded Mochada Shin anime cutscene + buffed all Reference cards (Brayden, Barrier, Mochada Shin)","🎲 Made Reference cards much rarer & tuned overall card rarities","📜 Added designated Patch Notes tab with full update history"]},
{ver:"V2.2 • CHAOS CHRISTMAS!",latest:false,items:["🎵 Replaced Lofi Jingle Bells with Lofi Run Run Rudolph","🏆 Win condition raised from Wave 75 to Wave 150","🌈 Progressive Zombies: Yellow (Wave 51+), Orange (Wave 76+), Red (Wave 101+)","🍀 1000-Kill Luck Bar + LUCKY WHISPER Shrine teleport card","🎁 Falling Presents every 3 minutes + S.A.N.T.A buffed to 1,500 Dmg (2nd Best Card)","🏛️ Duplicate cards show Roman numerals (II, III...) & upgrade","🌀 Capped blade spin speed + nerfed general card scaling & luck odds","🌍 Added separate Global Card Giver in Admin Panel"]},
{ver:"V2.1 • Cozy Christmas Update",latest:false,items:["❄️ Snowy arena, frozen ponds, snow-capped rocks & blinking Christmas trees/bushes","🎅 Santa hats added to all players (excluding zombies)","🎄 Added Christmas Sword, Jingle Bells & S.A.N.T.A Mech cards"]},
{ver:"V2.0 • Global & Co-Op Update",latest:false,items:["🌐 Firebase Global Top 50 Leaderboard & Live Admin Broadcasts","👥 Local Split-Screen Co-Op + Revive mechanics & Gamepad support","🃏 Added Reference, Exotic, Astral & Admin cards (Mochada Shin, Brayden, Barrier, Chronos, Whisper)"]},
{ver:"V1.0 • Original Release",latest:false,items:["⚔️ Core Lazy Arena cozy survival, orbiting swords, waves, medkits & upgrades"]}
];

const aceSprites=['♠','♥','♦','♣'].map((suit,idx)=>{
let c=document.createElement('canvas');c.width=28;c.height=38;let x=c.getContext('2d');
x.fillStyle='#fff';x.strokeStyle='#212529';x.lineWidth=2;x.beginPath();x.roundRect(1,1,26,36,4);x.fill();x.stroke();
x.fillStyle=(idx===1||idx===2)?'#e03131':'#111';x.font='900 10px Nunito';x.textAlign='left';x.textBaseline='top';x.fillText('A',4,3);
x.font='900 18px Nunito';x.textAlign='center';x.textBaseline='middle';x.fillText(suit,14,20);return c;
});

try{
firebase.initializeApp(firebaseConfig);db=firebase.firestore();
db.collection('admin_chat').orderBy('time','desc').limit(1).onSnapshot(snap=>{snap.forEach(doc=>{let d=doc.data();if(d.time&&(Date.now()-d.time.toMillis()<10000)){showAdminChat(d.msg);playSFX('orb');}});});
db.collection('admin_actions').orderBy('time','desc').limit(1).onSnapshot(snap=>{snap.forEach(doc=>{let d=doc.data();if(d.time&&(Date.now()-d.time.toMillis()<5000)){executeGlobalAction(d.act);}});});
setInterval(()=>{if(!isRunTainted&&db)syncLeaderboard();},60000);
}catch(e){}

let defaultPlayer={
x:ARENA_W/2-40,y:ARENA_H/2,radius:18,speed:5.5,hp:100,maxHp:100,swordTier:0,damage:25,facing:0,orbit:35,len:30,wid:8,rotSpd:0.08,count:1,rot:0,hitFlash:0,prevAppState:'PLAY',
dead:false,active:true,reviveTimer:0,knockback:12,regen:0,fire:false,fireLvl:0,ice:false,iceLvl:0,hasCelestial:false,adminOutput:false,
brayden:false,braydenLvl:0,braydenTimer:0,barrier:false,barrierLvl:0,barrierTimer:0,barrierState:'collapsed',barrierRadius:38,barrierTargetRadius:38,barrierColor:'#0dcaf0',
whisperTier:0,shadowMode:0,abilityCooldown:0,vampire:0,armor:0,chronos:false,chronosLvl:0,chronosTimer:0,hasMochadaShin:false,mochadaCutsceneUsed:false,mochadaAura:false,
jingleBells:false,aceCards:false,aceLvl:0,aceTimer:0,santaMech:false,santaLvl:0,santaTimer:0,
candyCaneEnchant:false,meICantSleep:false,meICantSleepLvl:0,meICantSleepTimer:0,chromebook:false,chromebookLvl:0,chromebookTimer:0,nutcrackerArmy:false,nutcrackerArmyLvl:0,nutcrackerTimer:0,rudolphRevenge:false,rudolphLvl:0,rudolphTimer:0,rudolphFlash:0,rudolphAngle:0,
starfall:false,starfallLvl:0,starfallTimer:0,frostNova:false,frostNovaLvl:0,frostNovaTimer:0,frostNovaRing:0,phantomChain:false,phantomLvl:0,
luckyWhisper:false,shrineBonus:25,shrine:{active:false,x:0,y:0,cooldown:0}
};
let defaultPlayer2=JSON.parse(JSON.stringify(defaultPlayer));defaultPlayer2.x=ARENA_W/2+40;defaultPlayer2.active=false;
let player=JSON.parse(JSON.stringify(defaultPlayer)),player2=JSON.parse(JSON.stringify(defaultPlayer2));

const swordMaterials=[
{name:"Wooden",color:"#8b4513",outline:"#5c2e0b",dmg:25,icon:"🪵",rarity:"Common"},
{name:"Gold",color:"#fcc419",outline:"#e67700",dmg:45,icon:"🪙",rarity:"Rare"},
{name:"Diamond",color:"#339af0",outline:"#1864ab",dmg:70,icon:"💎",rarity:"Legendary"},
{name:"Cosmic",color:"#1a0b2e",outline:"#cc5de8",dmg:110,icon:"🌌",rarity:"Mythical"},
{name:"Angelic",color:"#f8f9fa",outline:"#fcc419",dmg:200,icon:"👼",rarity:"Astral"},
{name:"Admin Sword",color:"#000000",outline:"#ff0000",dmg:1500,icon:"🗡️",rarity:"Admin"},
{name:"Christmas",color:"#d62828",outline:"#2b8a3e",dmg:420,icon:"🎄",rarity:"Christmas"}
];

const RARITY_ORDER=['Common','Uncommon','Rare','Legendary','Mythical','Astral','Exotic','Reference','REFRENCE (Christmas time)','Christmas','CHRISTMAS SPECIAL','Admin'];
const ROMAN_NUMERAL_ALLOWED_RARITIES=new Set(['REFRENCE (Christmas time)']);
const cardUsesRomanNumerals=card=>ROMAN_NUMERAL_ALLOWED_RARITIES.has(card.rarity);
const HIGH_ANIM_RARITIES=new Set(['Exotic','Reference','REFRENCE (Christmas time)','Christmas','CHRISTMAS SPECIAL','Admin']);
const isSwordCard=card=>card&&(String(card.id).startsWith('sword_')||['christmas_sword','admin_sword','candy_cane_enchant','mochada_shin'].includes(card.id));
const rarityKey=r=>String(r||'common').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

const baseDeck=[
{id:"spd",name:"Runners",desc:"+12% Move Speed",bg:"#e7f5ff",icon:"👟",rarity:"Common",do:p=>p.speed+=0.65},
{id:"len",name:"Reach",desc:"+10 Sword Length",bg:"#fff3bf",icon:"📏",rarity:"Common",do:p=>p.len+=10},
{id:"orb1",name:"Grip",desc:"+10 Orbit Range",bg:"#d8f5a2",icon:"🔭",rarity:"Common",do:p=>p.orbit+=10},
{id:"sturdy",name:"Sturdy",desc:"+10 Max HP",bg:"#f8f9fa",icon:"🛡️",rarity:"Common",do:p=>{p.maxHp+=10;p.hp+=10;}},
{id:"sharp",name:"Sharpen",desc:"+6 Base Damage",bg:"#d3f9d8",icon:"⚔️",rarity:"Uncommon",do:p=>p.damage+=6},
{id:"hp_up",name:"Thick Skin",desc:"+15 Max HP & Heal",bg:"#f1f3f5",icon:"🥩",rarity:"Uncommon",do:p=>{p.maxHp+=15;p.hp=p.maxHp;}},
{id:"agility",name:"Agility",desc:"+6% Spd, +8 Orbit",bg:"#e7f5ff",icon:"💨",rarity:"Uncommon",do:p=>{p.speed*=1.06;p.orbit+=8;}},
{id:"orb2",name:"Distant",desc:"+20 Orbit Range",bg:"#ffec99",icon:"🪐",rarity:"Rare",do:p=>p.orbit+=20},
{id:"spin",name:"Hurricane",desc:"+10% Spin Speed",bg:"#c5f6fa",icon:"🌪️",rarity:"Rare",do:p=>p.rotSpd=Math.min(0.28,p.rotSpd*1.10)},
{id:"hp",name:"Vitality",desc:"+30 Max HP & Heal",bg:"#d3f9d8",icon:"❤️",rarity:"Rare",do:p=>{p.maxHp+=30;p.hp=p.maxHp;}},
{id:"dual",name:"Dual Wield",desc:"Adds +1 Sword",bg:"#f3d9fa",icon:"⚔️",rarity:"Rare",do:p=>p.count+=1},
{id:"kb",name:"Repulse",desc:"Heavy Knockback",bg:"#f1f3f5",icon:"💨",rarity:"Rare",do:p=>p.knockback+=12},
{id:"jug",name:"Juggernaut",desc:"+14 Dmg, -10% Spd",bg:"#ffe3e3",icon:"🧱",rarity:"Rare",do:p=>{p.damage+=14;p.speed*=0.9;}},
{id:"vamp",name:"Vampirism",desc:"Heal 0.25 HP per kill",bg:"#ffe3e3",icon:"🦇",rarity:"Legendary",do:p=>p.vampire+=0.25},
{id:"armor",name:"Titanium Plating",desc:"-0.75 Zombie Damage",bg:"#e9ecef",icon:"⚙️",rarity:"Legendary",do:p=>p.armor+=0.75},
{id:"trinity",name:"Trinity",desc:"Adds +2 Swords",bg:"#f3d9fa",icon:"🔱",rarity:"Legendary",do:p=>p.count+=2},
{id:"whirl",name:"Whirlwind",desc:"+15% Spin, -10 Dmg",bg:"#eebefa",icon:"🌀",rarity:"Mythical",do:p=>{p.rotSpd=Math.min(0.28,p.rotSpd*1.15);p.damage=Math.max(5,p.damage-10);}},
{id:"colossal",name:"Colossal",desc:"+25 Sword Reach",bg:"#ffd43b",icon:"📐",rarity:"Mythical",do:p=>p.len+=25},
{id:"gravity",name:"Gravitational",desc:"+30 Orbit, +20 KB",bg:"#b197fc",icon:"🌌",rarity:"Mythical",do:p=>{p.orbit+=30;p.knockback+=20;}},
{id:"regen",name:"Mending",desc:"Aura heals 0.5 HP/sec",bg:"#eebefa",icon:"✨",rarity:"Astral",do:p=>p.regen+=0.5/60},
{id:"fire",name:"Scorch",desc:"Burns targets",bg:"#ffe066",icon:"🔥",rarity:"Astral",do:p=>{p.fire=true;p.fireLvl=(p.fireLvl||0)+1;}},
{id:"ice",name:"Frost",desc:"Slows targets 50%",bg:"#a5d8ff",icon:"❄️",rarity:"Astral",do:p=>{p.ice=true;p.iceLvl=(p.iceLvl||0)+1;}},
{id:"celestial",name:"Celestial Aura",desc:"+1 HP/sec, +15 Max HP",bg:"#ffec99",icon:"🌟",rarity:"Astral",do:p=>{p.regen+=1/60;p.maxHp+=15;p.hasCelestial=true;}},
{id:"whisper",name:"Whisper",desc:"Shadow Distraction",bg:"#d0bfff",icon:"👁️",rarity:"Exotic",do:p=>{p.whisperTier++;checkAbilityUI();}},
{id:"chronos",name:"Chronos",desc:"Freeze time (20s cd)",bg:"#c5f6fa",icon:"⏳",rarity:"Exotic",do:p=>{p.chronos=true;p.chronosLvl=(p.chronosLvl||0)+1;}},
{id:"starfall",name:"Starfall",desc:"Fires homing starlight bolts!",bg:"linear-gradient(135deg,#3b0764,#339af0)",icon:"🌠",rarity:"Exotic",do:p=>{p.starfall=true;p.starfallLvl=(p.starfallLvl||0)+1;p.damage+=30;}},
{id:"frost_nova",name:"Absolute Zero",desc:"Pulses freezing ice shockwaves",bg:"linear-gradient(135deg,#0c8599,#a5d8ff)",icon:"💠",rarity:"Exotic",do:p=>{p.frostNova=true;p.frostNovaLvl=(p.frostNovaLvl||0)+1;p.ice=true;p.iceLvl=Math.max(p.iceLvl||0,2);p.maxHp+=35;p.hp=Math.min(p.maxHp,p.hp+35);}},
{id:"phantom_chain",name:"Phantom Tempo",desc:"+20% Spd, +2 Swords & Chain Zap",bg:"linear-gradient(135deg,#2b0938,#f06595)",icon:"⚡",rarity:"Exotic",do:p=>{p.phantomChain=true;p.phantomLvl=(p.phantomLvl||0)+1;p.speed*=1.20;p.count+=2;p.rotSpd=Math.min(0.30,p.rotSpd*1.15);}},
{id:"ace_cards",name:"ACE",desc:"Playing Cards replace swords & shred foes!",bg:"linear-gradient(135deg,#111,#e03131)",icon:"♠️",rarity:"Exotic",do:p=>{p.aceLvl=(p.aceLvl||0)+1;p.aceCards=true;p.jingleBells=false;p.count=Math.max(p.count+(p.aceLvl>1?1:0),2);p.damage=Math.max(p.damage,340)+(p.aceLvl>1?120:0);p.wid=Math.max(p.wid,18);}},
{id:"lucky_whisper",name:"LUCKY WHISPER",desc:"Place Shrine -> Teleport for +25 Max HP & Heal",bg:"linear-gradient(135deg,#2b8a3e,#ffd43b)",icon:"⛩️",rarity:"CHRISTMAS SPECIAL",luckyOnly:true,do:p=>{if(p.luckyWhisper){p.shrineBonus=(p.shrineBonus||25)+25;if(p.shrine)p.shrine.cooldown=0;}p.luckyWhisper=true;if(!p.shrine)p.shrine={active:false,x:0,y:0,cooldown:0};checkAbilityUI();}},
{id:"barrier",name:"I Have A Barrier",desc:"Repelling Barrier & Knockback Wave",bg:"linear-gradient(135deg,#0dcaf0,#1971c2)",icon:"🧱",rarity:"Reference",do:p=>{p.barrier=true;p.barrierLvl=(p.barrierLvl||0)+1;p.barrierState='expanding';p.barrierTargetRadius=p.radius+95+(p.barrierLvl-1)*20;p.barrierColor='#0dcaf0';p.barrierTimer=0;p.damage+=35;}},
{id:"brayden",name:"Brayden",desc:"Super fat. Massive seismic stomps!",bg:"linear-gradient(135deg,#fcc419,#f76707)",icon:"🍔",rarity:"Reference",do:p=>{p.radius+=p.brayden?15:35;p.brayden=true;p.braydenLvl=(p.braydenLvl||0)+1;p.damage+=45;p.maxHp+=40;p.hp=Math.min(p.maxHp,p.hp+40);}},
{id:"mochada_shin",name:"Mochada Shin",desc:"10x Combo = Anime Wipe & 3 Katanas",bg:"linear-gradient(135deg,#1a1e29,#e03131)",icon:"🗡️",rarity:"Reference",do:p=>{if(p.hasMochadaShin){p.damage+=180;p.count+=1;}else{p.damage=Math.max(p.damage,520);}p.hasMochadaShin=true;p.mochadaAura=true;p.mochadaCutsceneUsed=false;}},
{id:"me_i_cant_sleep",name:"me I can't sleep",desc:"Active ability: puts all zombies to sleep for 15s (Roman extends duration)",bg:"linear-gradient(135deg,#182848,#6b8fc4)",icon:"😴",rarity:"REFRENCE (Christmas time)",do:p=>{p.meICantSleep=true;p.meICantSleepLvl=(p.meICantSleepLvl||0)+1;checkAbilityUI();}},
{id:"chromebook",name:"Chromebook",desc:"Laptops crush foes in the blizzard for 20 freezing dmg",bg:"linear-gradient(135deg,#263238,#90caf9)",icon:"💻",rarity:"REFRENCE (Christmas time)",do:p=>{p.chromebook=true;p.chromebookLvl=(p.chromebookLvl||0)+1;p.chromebookTimer=0;}},
{id:"christmas_sword",name:"Christmas Sword",desc:"Snow & Lights Blade (420 Dmg)",bg:"linear-gradient(135deg,#d62828,#2b8a3e)",icon:"🎄",rarity:"Christmas",do:p=>{if(p.swordTier===6)p.damage+=120;else p.damage=Math.max(p.damage,420);p.swordTier=6;}},
{id:"candy_cane_enchant",name:"Candy Cane Enchantment",desc:"+90 Dmg • Candy-striped blade • Freeze on hit",bg:"linear-gradient(135deg,#d62828,#ffffff,#2b8a3e)",icon:"🍬",rarity:"Christmas",do:p=>{p.candyCaneEnchant=true;p.damage+=90;p.ice=true;p.iceLvl=Math.max(p.iceLvl||0,1);}},
{id:"jingle_bells",name:"Jingle Bells",desc:"Bells replace swords (High Dmg)",bg:"linear-gradient(135deg,#fcc419,#d62828)",icon:"🔔",rarity:"Christmas",do:p=>{if(p.jingleBells){p.damage+=150;p.count+=1;}else{p.damage=Math.max(p.damage+200,520);}p.jingleBells=true;p.aceCards=false;p.wid=Math.max(p.wid,15);}},
{id:"nutcracker_army",name:"Nutcracker Army",desc:"Summons toy soldiers who attack nearby zombies",bg:"linear-gradient(135deg,#b4232b,#176b3a)",icon:"🪖",rarity:"CHRISTMAS SPECIAL",do:p=>{p.nutcrackerArmy=true;p.nutcrackerArmyLvl=(p.nutcrackerArmyLvl||0)+1;}},
{id:"rudolph_revenge",name:"Rudolph's Revenge",desc:"Every 5 kills, a reindeer appears and explodes after a countdown",bg:"linear-gradient(135deg,#7a1d2a,#e0f2ff)",icon:"🦌",rarity:"CHRISTMAS SPECIAL",do:p=>{p.rudolphRevenge=true;p.rudolphLvl=(p.rudolphLvl||0)+1;}},
{id:"santa_mech",name:"S.A.N.T.A",desc:"2nd Best Card! Mech w/ 1500-Dmg Missiles",bg:"linear-gradient(135deg,#d62828,#ffb703)",icon:"🤖",rarity:"CHRISTMAS SPECIAL",do:p=>{p.santaLvl=(p.santaLvl||0)+1;p.santaMech=true;p.damage=Math.max(p.damage,1500)+(p.santaLvl>1?300:0);p.count=Math.max(p.count,3);p.maxHp+=(p.santaLvl>1?150:300);p.hp=p.maxHp;p.armor+=5;p.radius=Math.max(p.radius,26);}},
{id:"admin_sword",name:"Admin Sword",desc:"1,500 Base Damage",bg:"linear-gradient(135deg,#111,#ff2a55)",icon:"🗡️",rarity:"Admin",do:p=>{if(p.swordTier===5)p.damage+=300;else p.damage=1500;p.swordTier=5;}},
{id:"admin_output",name:"Admins Output",desc:"Red Lightning Sword & Freeze",bg:"linear-gradient(135deg,#8a0303,#ff2a55)",icon:"⚡",rarity:"Admin",do:p=>{if(p.adminOutput)p.damage+=300;p.adminOutput=true;}},
{id:"admin_awake",name:"The Admins Awakening",desc:"Max All Stats & Abilities",bg:"linear-gradient(135deg,#09090f,#e03131)",icon:"🚀",rarity:"Admin",do:p=>{p.count=10;p.orbit=100;p.len=150;p.regen=5/60;p.fire=true;p.fireLvl=3;p.ice=true;p.iceLvl=3;p.knockback=100;p.swordTier=5;p.damage=1500;p.rotSpd=0.22;p.speed=10;p.vampire=5;p.armor=10;p.barrier=true;p.barrierLvl=Math.max(p.barrierLvl,1);p.barrierState='expanding';p.barrierTargetRadius=p.radius+120;p.barrierColor='#0dcaf0';p.barrierTimer=0;p.chronos=true;p.chronosLvl=Math.max(p.chronosLvl,1);p.whisperTier=Math.max(p.whisperTier,1);p.hasCelestial=true;p.adminOutput=true;p.brayden=true;p.braydenLvl=Math.max(p.braydenLvl,1);p.radius=Math.max(p.radius,53);checkAbilityUI();}}
];

function toRoman(num){const vals=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let res='';for(let[v,s]of vals){while(num>=v){res+=s;num-=v;}}return res||'I';}

function initSnowflakes(){
snowflakes=[];windStreaks=[];
let count=villageMode?320:175,w=canvas.width||window.innerWidth,h=canvas.height||window.innerHeight;
for(let i=0;i<count;i++){
let depth=Math.random(),layer=depth<0.45?0:(depth<0.82?1:2);
snowflakes.push({x:Math.random()*w,y:Math.random()*h,r:layer===0?Math.random()*1.3+0.8:(layer===1?Math.random()*2.2+1.5:Math.random()*3.4+2.4),vx:layer===0?-1.4-Math.random()*1.2:(layer===1?-2.6-Math.random()*2.2:-4.5-Math.random()*3.4),vy:layer===0?1+Math.random():(layer===1?1.8+Math.random()*1.6:2.8+Math.random()*2.2),alpha:layer===0?0.35+Math.random()*0.25:(layer===1?0.55+Math.random()*0.3:0.72+Math.random()*0.28),layer,phase:Math.random()*Math.PI*2});
}
for(let i=0;i<(villageMode?48:22);i++)windStreaks.push({x:Math.random()*w,y:Math.random()*h,len:45+Math.random()*110,spd:8+Math.random()*11,alpha:0.08+Math.random()*0.16,thick:1+Math.random()*1.8});
}

function resize(){canvas.width=wrapper.clientWidth;canvas.height=wrapper.clientHeight;if(snowflakes.length===0)initSnowflakes();}
window.addEventListener('resize',resize);
function initAudio(){if(!audioCtx)audioCtx=new AudioContext();if(audioCtx.state==='suspended')audioCtx.resume();}
function ensureAudioUnlocked(){initAudio();if(appState==='PLAY'||appState==='COUNTDOWN'||appState==='DRAFT'){const m=$('blowout-bgm');if(m&&m.paused&&!bgmInterval&&!deepBgmInterval&&!sadBgmInterval)startBlowoutMusic();}}
window.addEventListener('pointerdown',ensureAudioUnlocked,{passive:true});
window.addEventListener('keydown',ensureAudioUnlocked,{passive:true});
function playTone(freq,type,duration,vol,slideDown=false){if(!audioCtx)return;let osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,audioCtx.currentTime);if(slideDown)osc.frequency.exponentialRampToValueAtTime(freq/4,audioCtx.currentTime+duration);gain.gain.setValueAtTime(vol,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+duration);osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration);}
function playSFX(type){if(type==='hit')playTone(300+Math.random()*150,'sine',0.1,0.15,true);if(type==='orb')playTone(800+Math.random()*200,'sine',0.1,0.05);if(type==='medkit')playTone(600,'triangle',0.4,0.2);if(type==='crack'){playTone(1200,'square',0.1,0.6,true);playTone(800,'sawtooth',0.15,0.5,true);playTone(100,'sine',0.6,0.8,true);}}

function startLofiBGM(){startBlowoutMusic();}

function startSadJazzBGM(){stopBlowoutMusic();}

function startDeepJazzBGM(){startBlowoutMusic();}

function startBlowoutMusic(){
const music=$('blowout-bgm');
if(!music)return;
if(bgmInterval){clearInterval(bgmInterval);bgmInterval=null;}
if(sadBgmInterval){clearInterval(sadBgmInterval);sadBgmInterval=null;}
if(deepBgmInterval){clearInterval(deepBgmInterval);deepBgmInterval=null;}
music.loop=true;music.volume=0.38;
if(music.paused){
try{const promise=music.play();if(promise&&promise.catch)promise.catch(()=>{});}catch(e){}
}
}
function stopBlowoutMusic(){const m=$('blowout-bgm');if(m){m.pause();try{m.currentTime=0;}catch(e){}}if(bgmInterval){clearInterval(bgmInterval);bgmInterval=null;}if(sadBgmInterval){clearInterval(sadBgmInterval);sadBgmInterval=null;}if(deepBgmInterval){clearInterval(deepBgmInterval);deepBgmInterval=null;}}

function saveGameData(){if(villageMode||appState==='DEAD'||appState==='DYING'||appState==='WIN'||coopMode)return;localStorage.setItem('lazySave',JSON.stringify({wave,kills,luckKills,player,playerInventory,time:performance.now()-runStartTime}));}
function checkSave(){if(localPB.wave>0){let b=$('pb-box');if(b){b.style.display='block';b.innerHTML=`<div class="pb-title">Personal Best</div><div class="pb-stats">Wave ${localPB.wave} | 🧟 ${localPB.kills} Shredded</div>`;}}let s=localStorage.getItem('lazySave'),b=$('btn-continue');if(s&&b){b.classList.replace('btn-disabled','btn-light');b.innerText=`🔄 Continue Wave ${JSON.parse(s).wave}`;b.disabled=false;}else if(b){b.classList.replace('btn-light','btn-disabled');b.innerText="Continue Wave";b.disabled=true;}let lbBtn=$('btn-leaderboard');if(db&&lbBtn){lbBtn.classList.replace('btn-disabled','btn-accent');lbBtn.disabled=false;}}
async function syncLeaderboard(){if(!db)return;try{let snap=await db.collection('leaderboard').orderBy('wave','desc').limit(50).get(),list=$('lb-list');if(list){list.innerHTML='';snap.forEach((doc,i)=>{let d=doc.data(),m=Math.floor(d.time/60).toString().padStart(2,'0'),s=(d.time%60).toString().padStart(2,'0');list.innerHTML+=`<div class="lb-row"><div>🎄 #${i+1} ${escapeHTML(d.name)}<br><span class="lb-row-sub">⏱️ ${m}:${s}</span></div> <div>Wave ${d.wave}<br><span class="lb-row-sub">🧟 ${d.kills}</span></div></div>`;});}}catch(e){}}
async function showLeaderboard(){if(!db){alert("Database offline. Check connection.");return;}let lb=$('leaderboard-overlay');if(lb)lb.style.display='flex';clearGamepadFocus();syncLeaderboard();}
function uploadScore(){if(isRunTainted||!db)return;let s=Math.floor((performance.now()-runStartTime)/1000),p1Name=localStorage.getItem('lazyName')||"Player 1",finalName=coopMode?(p1Name+" & "+(localStorage.getItem('lazyName2')||"Player 2")):p1Name;try{db.collection('leaderboard').add({name:finalName,wave:wave,kills:kills,time:s,date:firebase.firestore.FieldValue.serverTimestamp()});}catch(e){}}

function renderPatchNotes(){const list=$('pn-list');if(!list)return;list.innerHTML='';let customNote=localStorage.getItem('lazyUpdateStr_v221');if(customNote)list.innerHTML+=`<div class="pn-card latest"><div class="pn-ver">✨ Creator Update Note</div><ul class="pn-items"><li>• ${escapeHTML(customNote)}</li></ul></div>`;patchNotesHistory.forEach(pn=>{let cls=(pn.latest&&!customNote)?'pn-card latest':'pn-card';list.innerHTML+=`<div class="${cls}"><div class="pn-ver">🎅 ${escapeHTML(pn.ver)}</div><ul class="pn-items">${pn.items.map(it=>`<li>• ${escapeHTML(it)}</li>`).join('')}</ul></div>`;});}
function showPatchNotes(){renderPatchNotes();let el=$('patchnotes-overlay');if(el)el.style.display='flex';clearGamepadFocus();}

function togglePause(){if(appState==='PLAY'||appState==='COUNTDOWN'){player.prevAppState=appState;appState='PAUSED';stopBlowoutMusic();saveGameData();let po=$('pause-overlay');if(po)po.style.display='flex';clearGamepadFocus();}else if(appState==='PAUSED'){appState=player.prevAppState||'PLAY';startBlowoutMusic();let po=$('pause-overlay');if(po)po.style.display='none';}}
function pauseToMenu(){saveGameData();let po=$('pause-overlay');if(po)po.style.display='none';returnToMenu();}
function leaveGame(){saveGameData();window.close();setTimeout(()=>{location.href="about:blank";},100);}
function initiateRunModeSelection(loadSave){initAudio();let name=localStorage.getItem('lazyName')||"Player 1";localStorage.setItem('lazyName',name);if(loadSave){loadingWithSaveObject=true;selectMatchMode('single');}else{loadingWithSaveObject=false;let mo=$('mode-overlay');if(mo)mo.style.display='flex';clearGamepadFocus();}}
function filterName(name){if(!name)return"Player";if(/(sex|porn|dick|cock|pussy|fuck|shit|bitch|cunt|nude|tits|boobs|vagina|penis|whore|slut|asshole|nigga|nigger|faggot)/i.test(name))return"NULL";return name;}
let pendingMode='';
function openVillageModeChoice(){let mo=$('mode-overlay'),vo=$('village-mode-overlay');if(mo)mo.style.display='none';if(vo)vo.style.display='flex';clearGamepadFocus();}
function closeVillageModeChoice(){let vo=$('village-mode-overlay'),mo=$('mode-overlay');if(vo)vo.style.display='none';if(mo)mo.style.display='flex';clearGamepadFocus();}
function selectMatchMode(mode){let mo=$('mode-overlay'),vo=$('village-mode-overlay');if(mo)mo.style.display='none';if(vo)vo.style.display='none';pendingMode=mode;let no=$('name-overlay'),p1i=$('p1-name-input'),p2i=$('p2-name-input');p1i.value=localStorage.getItem('lazyName')||"";if(mode==='coop'||mode==='village-coop'){p2i.value=localStorage.getItem('lazyName2')||"";p2i.style.display='block';}else{p2i.style.display='none';}no.style.display='flex';p1i.focus();clearGamepadFocus();}
function confirmNames(){
let p1=filterName($('p1-name-input').value.trim()||"Player 1"),p2=filterName($('p2-name-input').value.trim()||"Player 2");
localStorage.setItem('lazyName',p1);if(pendingMode==='coop'||pendingMode==='village-coop')localStorage.setItem('lazyName2',p2);
$('name-overlay').style.display='none';
let mm=$('main-menu');if(mm){mm.style.opacity='0';mm.style.pointerEvents='none';}
villageMode=pendingMode==='village'||pendingMode==='village-coop';
if(pendingMode==='single'||pendingMode==='village'){coopMode=false;isDynamicSplit=false;let t2=$('track-p2');if(t2)t2.style.display='none';let uh=$('ui-hp-text');if(uh)uh.innerText="100 / 100 HP";launchGame(loadingWithSaveObject&&!villageMode);}
else if(pendingMode==='coop'||pendingMode==='village-coop'){coopMode=true;isDynamicSplit=true;let t2=$('track-p2');if(t2)t2.style.display='block';let uh=$('ui-hp-text');if(uh)uh.innerText="100 / 100 HP (P1)";let uh2=$('ui-hp-text-p2');if(uh2)uh2.innerText="WAITING... (P2)";launchGame(loadingWithSaveObject&&!villageMode);}
}

function closeOverlay(id){let el=$(id);if(el)el.style.display='none';clearGamepadFocus();}
function promptAdminUpdate(){let code=prompt("Enter Creator Code:");if(code==="0313"){let newText=prompt("Enter new update patch notes:");if(newText){localStorage.setItem('lazyUpdateStr_v221',newText);renderPatchNotes();}}else if(code!==null)alert("Incorrect Creator Code.");}
function clearGamepadFocus(){document.querySelectorAll('.gamepad-focus').forEach(el=>el.classList.remove('gamepad-focus'));}
function showNotif(text,icon,type="normal",keepOpen=false){const banner=$('notif-banner');if(!banner)return;$('notif-icon').innerText=icon;$('notif-text').innerText=text;banner.className='banner active';if(type==="urgent")banner.classList.add('urgent');if(notifTimer)clearTimeout(notifTimer);if(!keepOpen)notifTimer=setTimeout(()=>banner.className='banner',3000);}
function hideNotif(){let nb=$('notif-banner');if(nb)nb.className='banner';}
function showAdminChat(msg){let box=$('admin-chat-box');if(box){let amsg=$('admin-chat-msg');if(amsg)amsg.innerText=msg;box.style.display='block';if(adminChatTimer)clearTimeout(adminChatTimer);adminChatTimer=setTimeout(()=>{box.style.display='none';},6000);}}

function checkAbilityUI(){
const updatePlayer=(p,suffix,enabled)=>{
const whisper=$('ability-btn-'+suffix),shrine=$('shrine-btn-'+suffix),sleep=$('sleep-btn-'+suffix);
const cd=Math.ceil((p.abilityCooldown||0)/60);
if(whisper){whisper.style.display=(enabled&&p.whisperTier>0&&!p.dead)?'block':'none';whisper.disabled=cd>0;whisper.innerText=cd>0?`👁️ Whisper (${cd}s)`:'👁️ Whisper (RB)';}
if(shrine){if(enabled&&p.luckyWhisper&&!p.dead){shrine.style.display='block';if(!p.shrine)p.shrine={active:false,x:0,y:0,cooldown:0};shrine.disabled=cd>0||(!p.shrine.active&&p.shrine.cooldown>0);shrine.innerText=cd>0?`⛩️ Shrine (${cd}s)`:p.shrine.active?'⛩️ Teleport Shrine (LB)':(p.shrine.cooldown>0?`⛩️ Shrine (${Math.ceil(p.shrine.cooldown/60)}s)`:'⛩️ Place Shrine (LB)');}else shrine.style.display='none';}
if(sleep){sleep.style.display=(enabled&&p.meICantSleep&&!p.dead)?'block':'none';sleep.disabled=cd>0;sleep.innerText=cd>0?`😴 Sleep (${cd}s)`:'😴 Put Zombies to Sleep';}
};
updatePlayer(player,'p1',true);updatePlayer(player2,'p2',coopMode&&player2.active);
}

function triggerLuckyShrine(p){
if(!p.luckyWhisper||p.dead||appState!=='PLAY'||(p.abilityCooldown||0)>0)return;
if(!p.shrine)p.shrine={active:false,x:0,y:0,cooldown:0};
if(!p.shrine.active){if(p.shrine.cooldown>0){showNotif(`Shrine recharging (${Math.ceil(p.shrine.cooldown/60)}s)`,"⛩️","normal");return;}p.shrine.active=true;p.shrine.x=p.x;p.shrine.y=p.y;p.abilityCooldown=300;checkAbilityUI();spawnJuice(p.x,p.y,'#ffd43b',16);playSFX('orb');showNotif("Lucky Shrine Placed!","⛩️","normal");checkAbilityUI();}
else{let bonus=p.shrineBonus||25;spawnJuice(p.x,p.y,'#ffd43b',16);shockwaves.push({x:p.x,y:p.y,r:10,maxR:120,color:'#ffd43b',alpha:1});p.x=p.shrine.x;p.y=p.shrine.y;p.maxHp+=bonus;p.hp=p.maxHp;p.shrine.active=false;p.shrine.cooldown=1500;p.abilityCooldown=300;checkAbilityUI();spawnJuice(p.x,p.y,'#40c057',22);spawnJuice(p.x,p.y,'#ffd43b',16);shockwaves.push({x:p.x,y:p.y,r:10,maxR:160,color:'#51cf66',alpha:1});spawnDmg(p.x,p.y,`MAX HP +${bonus}!`);playSFX('medkit');showNotif(`Shrine Teleport! Full Heal +${bonus} Max HP!`,"⛩️","normal");updateUI();checkAbilityUI();}
}

function updateLuckBarUI(){let wrap=$('luck-bar-wrap'),fill=$('luck-bar-fill'),text=$('luck-bar-text');if(!wrap||!fill||!text)return;if(appState==='MENU'||appState==='DYING'||appState==='DEAD'||appState==='WIN'){wrap.style.display='none';return;}wrap.style.display='block';fill.style.width=Math.min(100,(luckKills/1000)*100)+'%';text.innerText=`🍀 LUCK: ${luckKills} / 1000`;}
function addLuckKills(n){luckKills+=n;updateLuckBarUI();}
function rollExoticCard(forLucky){if(!forLucky&&Math.random()<0.05)return{...baseDeck.find(c=>c.id==='ace_cards')};let others=baseDeck.filter(c=>c.rarity==='Exotic'&&c.id!=='ace_cards');return{...others[Math.floor(Math.random()*others.length)]};}
function getLuckyCard(){let r=Math.random();if(r<0.005)return{...baseDeck.find(c=>c.id==='ace_cards')};if(r<0.017)return{...baseDeck.find(c=>c.id==='lucky_whisper')};if(r<0.029)return{...baseDeck.find(c=>c.id==='santa_mech')};if(r<0.059){let p=baseDeck.filter(c=>c.rarity==='Christmas');return{...p[Math.floor(Math.random()*p.length)]};}if(r<0.065){let p=baseDeck.filter(c=>c.rarity==='Reference');return{...p[Math.floor(Math.random()*p.length)]};}return rollExoticCard(true);}
function triggerLuckBurst(){
luckKills-=1000;updateLuckBarUI();clearProjectiles();
let wrap=$('luck-bar-wrap');if(wrap){wrap.classList.remove('bursting');void wrap.offsetWidth;wrap.classList.add('bursting');}
spawnJuice(player.x,player.y,'#ffd43b',30);spawnJuice(player.x,player.y,'#40c057',20);if(coopMode&&player2.active)spawnJuice(player2.x,player2.y,'#ffd43b',30);playSFX('medkit');
isLuckyDraft=true;luckyReturnState='PLAY';appState='DRAFT';let dr=$('draft-overlay');if(dr)dr.style.display='flex';p1Drafted=false;p2Drafted=(!coopMode||!player2.active);
let t1=$('draft-title-p1');if(t1){t1.innerText="🍀 1000 KILL LUCKY CARD! 🍀";t1.style.color="#e67700";t1.style.textShadow="0 0 20px rgba(255,212,59,0.9)";}
if(coopMode&&player2.active){let da2=$('draft-p2-area');if(da2)da2.style.display='flex';let t2=$('draft-title-p2');if(t2){t2.innerText="🍀 P2 LUCKY CARD! 🍀";t2.style.color="#e67700";t2.style.textShadow="0 0 20px rgba(255,212,59,0.9)";}}else{let da2=$('draft-p2-area');if(da2)da2.style.display='none';}
const cont1=$('draft-container-p1');if(cont1){cont1.innerHTML='';renderCards([getLuckyCard()],cont1,player,1,false,true);}
const cont2=$('draft-container-p2');if(cont2){cont2.innerHTML='';if(coopMode&&player2.active)renderCards([getLuckyCard()],cont2,player2,2,false,true);}
}

function forceClearDraftUI(){p1Drafted=false;p2Drafted=false;isLuckyDraft=false;let dc1=$('draft-container-p1');if(dc1)dc1.innerHTML='';let dc2=$('draft-container-p2');if(dc2)dc2.innerHTML='';let ov=$('draft-overlay');if(ov)ov.style.display='none';}
function triggerWhisper(p){if(p.whisperTier>0&&p.shadowMode<=0&&!p.dead&&appState==='PLAY'&&(p.abilityCooldown||0)<=0){p.shadowMode=300+(p.whisperTier*60);p.abilityCooldown=300;playSFX('orb');checkAbilityUI();}}
function triggerMeICantSleep(p){if(!p.meICantSleep||p.dead||appState!=='PLAY'||(p.abilityCooldown||0)>0||!enemies.some(z=>!z.dead))return;p.abilityCooldown=300;const duration=900+((p.meICantSleepLvl||1)-1)*300;enemies.forEach(z=>{if(!z.dead)z.sleep=Math.max(z.sleep||0,duration);});shockwaves.push({x:p.x,y:p.y,r:p.radius,maxR:280,color:'#8fd3ff',alpha:0.85});spawnJuice(p.x,p.y,'#bde0fe',22);showNotif("ME I CAN'T SLEEP — ZOMBIES ASLEEP","😴","urgent",false);playSFX('orb');checkAbilityUI();}

function simulateLoad(){
renderPatchNotes();let f=$('loading-fill'),t=$('loading-text'),p=0;resize();genMap();initSnowflakes();cam={x:player.x-canvas.width/2,y:player.y-canvas.height/2};
let sc=$('admin-specific-card');if(sc&&sc.options.length===0)baseDeck.forEach(c=>{let opt=document.createElement('option');opt.value=c.id;opt.innerText=`[${c.rarity}] ${c.name}`;sc.appendChild(opt);});
let gc=$('admin-global-card');if(gc&&gc.options.length===0)baseDeck.forEach(c=>{let opt=document.createElement('option');opt.value=c.id;opt.innerText=`[${c.rarity}] ${c.name}`;gc.appendChild(opt);});
let int=setInterval(()=>{p+=Math.random()*25;if(p>=100){p=100;clearInterval(int);if(t)t.innerText="Chaos Blizzard Ready";setTimeout(()=>{let lc=$('loading-container');if(lc)lc.style.display='none';let mb=$('menu-buttons');if(mb)mb.style.display='flex';checkSave();},300);}if(f)f.style.width=p+'%';},100);
}

function launchGame(loadSave){
let dScreen=$('death-overlay');if(dScreen){dScreen.classList.remove('visible');setTimeout(()=>{dScreen.style.display='none';},500);}
let wScreen=$('win-overlay');if(wScreen){wScreen.classList.remove('visible');setTimeout(()=>{wScreen.style.display='none';},500);}
let ab=$('action-bar');if(ab)ab.style.display='flex';
let dw=$('drawer-wrapper');if(dw)dw.style.display='block';
resize();clearGamepadFocus();
if(loadSave&&!coopMode){let s=JSON.parse(localStorage.getItem('lazySave'));wave=s.wave;kills=s.kills;luckKills=s.luckKills||0;player=Object.assign(JSON.parse(JSON.stringify(defaultPlayer)),s.player);if(!player.shrine)player.shrine={active:false,x:0,y:0,cooldown:0};playerInventory=s.playerInventory;runStartTime=performance.now()-s.time;}
else{wave=1;kills=0;luckKills=0;player=JSON.parse(JSON.stringify(defaultPlayer));playerInventory={};player2Inventory={};if(coopMode)player2=JSON.parse(JSON.stringify(defaultPlayer2));localStorage.removeItem('lazySave');runStartTime=performance.now();}
if(villageMode){villageHealth=villageMaxHealth=1500;villageCoins=0;villageCoinMultiplier=1;villageWaveStartHealth=villageHealth;villagePerkLevels={};player.x=villageCenter.x-55;player.y=villageCenter.y+105;}
enemies=[];particles=[];damageTexts=[];medkits=[];presents=[];orbs=[];slashes=[];lightnings=[];missiles=[];shotCards=[];starBolts=[];playerTrail=[];shockwaves=[];chromebookDrops=[];smokePuffs=[];screenShake=0;combo=0;comboTimer=0;shattered=false;player.hitFlash=0;if(coopMode)player2.hitFlash=0;lastMedkitTime=performance.now();lastPresentTime=performance.now();isRunTainted=false;isSpawning=false;zombiesToSpawn=0;spawnTimer=0;mochadaCutscene={active:false,timer:0,owner:0,cuts:[]};isLuckyDraft=false;
cam={x:player.x-canvas.width/2,y:player.y-canvas.height/2};targetCam={...cam};if(coopMode){cam2={x:player2.x-canvas.width/2,y:player2.y-canvas.height/2};targetCam2={...cam2};}
if(villageMode)genVillageMap();else genMap();initSnowflakes();
renderDrawer();updateUI();checkAbilityUI();startCountdown();updateLuckBarUI();
const bgmEl=$('blowout-bgm');if(bgmEl){try{bgmEl.currentTime=0;}catch(e){}}
if(adminWeather&&!villageMode)startDeepJazzBGM();else startBlowoutMusic();
}

function returnToMenu(){
stopBlowoutMusic();
let dScreen=$('death-overlay');if(dScreen){dScreen.classList.remove('visible');setTimeout(()=>{dScreen.style.display='none';},500);}
let wScreen=$('win-overlay');if(wScreen){wScreen.classList.remove('visible');setTimeout(()=>{wScreen.style.display='none';},500);}
let ab=$('action-bar');if(ab)ab.style.display='flex';
let dw=$('drawer-wrapper');if(dw)dw.style.display='block';
['ability-btn-p1','ability-btn-p2','shrine-btn-p1','shrine-btn-p2','sleep-btn-p1','sleep-btn-p2'].forEach(id=>{let el=$(id);if(el)el.style.display='none';});
resize();clearGamepadFocus();coopMode=false;isDynamicSplit=false;villageMode=false;
let vh=$('village-hud');if(vh)vh.style.display='none';let vc=$('village-coin-corner');if(vc)vc.style.display='none';
let m=$('main-menu');if(m){m.style.display='flex';m.style.opacity='1';m.style.pointerEvents='auto';}
let lc=$('loading-container');if(lc)lc.style.display='flex';let mb=$('menu-buttons');if(mb)mb.style.display='none';
let lf=$('loading-fill');if(lf)lf.style.width='0%';let lt=$('loading-text');if(lt)lt.innerText="Booting Engine...";
appState='MENU';updateLuckBarUI();simulateLoad();
}

function updateUI(){
let uw=$('ui-wave');if(uw)uw.innerText=villageMode?`❄️ Wave ${wave}/50`:`❄️ Wave ${wave}`;
let uz=$('ui-zombies');if(uz)uz.innerText=`🧟 ${enemies.length+zombiesToSpawn}`;
let uih=$('ui-highscore');if(uih)uih.innerText=villageMode?`🏘️ Village`:`🎄 PB: ${Math.max(localPB.wave,wave)}`;
let uihf=$('ui-hp-fill'),uiht=$('ui-hp-text');
if(uihf&&uiht){if(player.dead){uihf.style.width='0%';uiht.innerText=`DEAD (P1)`;}else{uihf.style.width=Math.max(0,(player.hp/player.maxHp)*100)+'%';uiht.innerText=`${Math.ceil(player.hp)} / ${player.maxHp} HP `+(coopMode?"(P1)":"");}}
if(coopMode){let uihf2=$('ui-hp-fill-p2'),uiht2=$('ui-hp-text-p2');if(uihf2&&uiht2){if(!player2.active){uihf2.style.width='0%';uiht2.innerText=`WAITING... (P2)`;}else if(player2.dead){uihf2.style.width='0%';uiht2.innerText=`DEAD (P2)`;}else{uihf2.style.width=Math.max(0,(player2.hp/player2.maxHp)*100)+'%';uiht2.innerText=`${Math.ceil(player2.hp)} / ${player2.maxHp} HP (P2)`;}}}
const cUI=$('combo-ui');if(cUI){if(comboTimer>0&&combo>1){cUI.style.opacity=1;cUI.innerText=`${combo}x COMBO`;cUI.style.transform=`translateX(-50%) scale(${1+(comboTimer/150)*0.2})`;}else{cUI.style.opacity=0;}}
let rb=$('revive-banner');if(rb){rb.className=(coopMode&&player2.active&&(player.dead||player2.dead))?'banner urgent active':'banner urgent';}
updateVillageHUD();updateLuckBarUI();
}

function clearProjectiles(){reindeerBombs=[];missiles=[];shotCards=[];starBolts=[];slashes=[];lightnings=[];shockwaves=[];chromebookDrops=[];}
function startCountdown(){if(appState==='COUNTDOWN')return;clearProjectiles();appState='COUNTDOWN';let c=5;showNotif(`Wave ${wave} starts in ${c}...`,"⏳","normal",true);let int=setInterval(()=>{if(appState==='PAUSED'||appState==='DRAFT')return;c--;if(c>0)showNotif(`Wave ${wave} starts in ${c}...`,"⏳","normal",true);else if(c===0)showNotif(`FIGHT!`,"🔥","urgent",false);else{clearInterval(int);appState='PLAY';isSpawning=true;spawnWave();}},1000);}
function spawnWave(){if(appState!=='PLAY')return;updateUI();zombiesToSpawn=(coopMode?8:4)+Math.floor(wave*2.5);spawnTimer=0;isSpawning=true;}
function triggerWin(){
stopBlowoutMusic();appState='WIN';clearProjectiles();if(bgmInterval){clearInterval(bgmInterval);bgmInterval=null;}if(deepBgmInterval){clearInterval(deepBgmInterval);deepBgmInterval=null;}
hideNotif();$('action-bar').style.display='none';$('drawer-wrapper').style.display='none';$('combo-ui').style.opacity=0;
['ability-btn-p1','ability-btn-p2','shrine-btn-p1','shrine-btn-p2','sleep-btn-p1','sleep-btn-p2'].forEach(id=>{let el=$(id);if(el)el.style.display='none';});
let vh=$('village-hud');if(vh)vh.style.display='none';let vc=$('village-coin-corner');if(vc)vc.style.display='none';
updateLuckBarUI();resize();$('ws-kills').innerText=kills;
let s=Math.floor((performance.now()-runStartTime)/1000);
if(!villageMode&&!isRunTainted&&wave>=localPB.wave){localPB={wave:wave,kills:kills,time:s};localStorage.setItem('lazyPB',JSON.stringify(localPB));uploadScore();}
if(villageMode){let ws=$('win-subtitle');if(ws)ws.innerText='🏘️ PROTECT THE VILLAGE • 50 WAVES CLEARED';}
localStorage.removeItem('lazySave');playSFX('orb');
let wScreen=$('win-overlay');if(wScreen){wScreen.style.display='flex';void wScreen.offsetWidth;wScreen.classList.add('visible');}
}
function checkWave(){
if(enemies.length===0&&zombiesToSpawn===0&&!isSpawning&&appState==='PLAY'){
clearProjectiles();
if(villageMode){if(wave>=50){triggerWin();return;}wave++;villageCoins+=50;if(villageHealth>=villageWaveStartHealth)villageCoins+=75;villageWaveStartHealth=villageHealth;updateUI();openVillageShop();return;}
if(wave>=150){triggerWin();return;}
saveGameData();wave++;
if(!isRunTainted&&wave>localPB.wave){localPB.wave=wave;localPB.kills=kills;localPB.time=Math.floor((performance.now()-runStartTime)/1000);localStorage.setItem('lazyPB',JSON.stringify(localPB));uploadScore();}
if(wave>1&&(wave-1)%3===0)showDraft();else startCountdown();
}
}

function getDraftPool(targetedHero){
let pool=[],noSwords=!!(targetedHero.jingleBells||targetedHero.aceCards);
let getRarity=()=>{if(admin.unlocked&&Math.random()<0.0012)return'AdminAwake';let r=Math.random();if(r<0.0025)return'CHRISTMAS SPECIAL';if(r<0.0060)return'Christmas';if(r<0.0082)return'REFRENCE (Christmas time)';if(r<0.0102)return'Reference';if(r<0.0152)return'Exotic';if(r<0.0220)return'Astral';if(r<0.0380)return'Mythical';if(r<0.0730)return'Legendary';if(r<0.1930)return'Rare';if(r<0.4430)return'Uncommon';return'Common';};
for(let i=0;i<3;i++){
let targetRarity=getRarity(),chosen;
if(targetRarity==='AdminAwake')chosen={...baseDeck.find(c=>c.id==='admin_awake')};
else if(targetRarity==='Exotic')chosen=rollExoticCard(false);
else{let availableCards=baseDeck.filter(c=>c.rarity===targetRarity&&!c.luckyOnly&&!(noSwords&&c.id==='christmas_sword'));if(availableCards.length===0)availableCards=baseDeck.filter(c=>c.rarity==='Common');chosen={...availableCards[Math.floor(Math.random()*availableCards.length)]};}
pool.push(chosen);
}
if(!noSwords){
if(targetedHero.swordTier<4&&Math.random()<0.20){let nextTier=targetedHero.swordTier+1,mat=swordMaterials[nextTier],slot=Math.floor(Math.random()*3);if(!['Exotic','Reference','REFRENCE (Christmas time)','Admin','Christmas','CHRISTMAS SPECIAL'].includes(pool[slot].rarity))pool[slot]={id:"sword_"+nextTier,name:"Enhancement ("+mat.name+")",desc:`Damage -> ${mat.dmg}`,bg:`linear-gradient(135deg, ${mat.color}, ${mat.outline})`,icon:mat.icon,rarity:mat.rarity,do:p=>{p.swordTier=nextTier;p.damage=Math.max(p.damage,mat.dmg);}};}
else if(targetedHero.swordTier===4&&Math.random()<0.02){let mat=swordMaterials[6],slot=Math.floor(Math.random()*3);if(!['Exotic','Reference','REFRENCE (Christmas time)','Admin','Christmas','CHRISTMAS SPECIAL'].includes(pool[slot].rarity))pool[slot]={id:"christmas_sword",name:"Christmas Sword",desc:"Snow & Lights Blade (420 Dmg)",bg:`linear-gradient(135deg, ${mat.color}, ${mat.outline})`,icon:mat.icon,rarity:mat.rarity,do:p=>{if(p.swordTier===6)p.damage+=120;else p.damage=Math.max(p.damage,mat.dmg);p.swordTier=6;}};}
}
return pool;
}

function renderCards(pool,container,targetedHero,ownerId,isAdminDrop=false,isLucky=false){
let btnHints=['<div class="xbox-btn xbox-x">X</div>','<div class="xbox-btn xbox-y">Y</div>','<div class="xbox-btn xbox-a">A</div>'],inv=(ownerId===2)?player2Inventory:playerInventory;
pool.forEach((c,i)=>{
let d=document.createElement('div'),rKey=rarityKey(c.rarity),rColor=`var(--rarity-${rKey})`,existingCount=inv[c.id]?inv[c.id].count:0,nextCount=existingCount+1,romanAllowed=cardUsesRomanNumerals(c);
let baseN=c.baseName||c.name.replace(/\s+[IVXLCDM]+$/,''),displayName=romanAllowed?(nextCount>1?`${baseN} ${toRoman(nextCount)}`:baseN):baseN;
let romanBadge=romanAllowed&&nextCount>1?`<div class="card-roman-badge">${toRoman(nextCount)}</div>`:'',swordCls=isSwordCard(c)?' sword-card':'',rarityCls=` rarity-${rKey}`,sheenHtml=(HIGH_ANIM_RARITIES.has(c.rarity)||isSwordCard(c))?'<div class="card-sheen"></div>':'';
d.className=`draft-card draft-card-p${ownerId}${(nextCount>1&&romanAllowed?' stacked-card':'')+rarityCls+swordCls}`;d.style.animationDelay=`${i*0.1}s`;d.style.borderColor=rColor;
let btnUI=(isAdminDrop||isLucky)?'<div class="xbox-btn xbox-a" style="position:absolute; right:-12px; top:50%; transform:translateY(-50%); z-index:5;">A</div>':btnHints[i];
d.innerHTML=`${sheenHtml}${romanBadge}<div class="draft-art" style="background:${c.bg}">${c.icon}</div><div class="draft-title">${displayName}</div><div class="draft-rarity" style="color:${rColor}">${c.rarity}</div><div class="draft-desc">${c.desc}</div>${btnUI}`;
d.onclick=()=>{
if(isLucky){if((ownerId===1&&p1Drafted)||(ownerId===2&&p2Drafted))return;c.do(targetedHero);addCard(c,ownerId);checkAbilityUI();if(ownerId===1){p1Drafted=true;container.innerHTML='<div style="color:#2b8a3e; font-weight:900; font-size: 24px;">CLAIMED!</div>';}else{p2Drafted=true;container.innerHTML='<div style="color:#e03131; font-weight:900; font-size: 24px;">CLAIMED!</div>';}if(p1Drafted&&p2Drafted)setTimeout(()=>{let ret=luckyReturnState||'PLAY';forceClearDraftUI();appState=ret;updateUI();},350);}
else if(!isAdminDrop){if((ownerId===1&&p1Drafted)||(ownerId===2&&p2Drafted))return;c.do(targetedHero);addCard(c,ownerId);checkAbilityUI();if(ownerId===1){p1Drafted=true;container.innerHTML='<div style="color:#2b8a3e; font-weight:900; font-size: 24px;">READY!</div>';}else{p2Drafted=true;container.innerHTML='<div style="color:#e03131; font-weight:900; font-size: 24px;">READY!</div>';}if(p1Drafted&&p2Drafted)setTimeout(()=>{forceClearDraftUI();updateUI();startCountdown();},500);}
else{c.do(player);addCard(c,1);if(coopMode&&player2.active){c.do(player2);addCard(c,2);}checkAbilityUI();forceClearDraftUI();updateUI();startCountdown();}
};container.appendChild(d);
});
}

function showDraft(){
isLuckyDraft=false;appState='DRAFT';clearProjectiles();let dr=$('draft-overlay');if(dr)dr.style.display='flex';p1Drafted=false;p2Drafted=(!coopMode||!player2.active);
let t1=$('draft-title-p1');if(t1){t1.style.color="var(--primary-dark)";t1.style.textShadow="0 2px 10px rgba(255,255,255,0.8)";}
if(coopMode&&player2.active){let da2=$('draft-p2-area');if(da2)da2.style.display='flex';if(t1)t1.innerText="P1 Upgrade";let t2=$('draft-title-p2');if(t2){t2.innerText="P2 Select Upgrade";t2.style.color="var(--danger)";t2.style.textShadow="0 2px 10px rgba(255,255,255,0.8)";}}else{let da2=$('draft-p2-area');if(da2)da2.style.display='none';if(t1)t1.innerText="Select an Upgrade";}
const cont1=$('draft-container-p1');if(cont1){cont1.innerHTML='';renderCards(getDraftPool(player),cont1,player,1,false);}
const cont2=$('draft-container-p2');if(cont2){cont2.innerHTML='';if(coopMode&&player2.active)renderCards(getDraftPool(player2),cont2,player2,2,false);}
}

function escapeHTML(str){return str.replace(/[&<>'"]/g,tag=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[tag]));}
function addCard(c,ownerId){
let inv=(ownerId===2)?player2Inventory:playerInventory,baseN=c.baseName||c.name.replace(/\s+[IVXLCDM]+$/,'');
if(inv[c.id]){inv[c.id].count++;inv[c.id].name=cardUsesRomanNumerals(c)?baseN+' '+toRoman(inv[c.id].count):baseN;}else{inv[c.id]={...c,baseName:baseN,name:baseN,count:1};}
renderDrawer();let w=$('drawer-wrapper'),h=$('drawer-handle');
if(w&&!w.classList.contains('open')){w.classList.add('open');if(h)h.innerText='▼ Deck';setTimeout(()=>{w.classList.remove('open');if(h)h.innerText='▲ Deck';},2500);}
}
function renderDrawer(){
const d=$('drawer-content');if(!d)return;d.innerHTML='';
const mk=(i,label)=>{let rKey=rarityKey(i.rarity),swordCls=isSwordCard(i)?' sword-card':'',sheen=(HIGH_ANIM_RARITIES.has(i.rarity)||isSwordCard(i))?'<div class="card-sheen"></div>':'',badge=cardUsesRomanNumerals(i)&&i.count>1?`<div class="card-badge">${toRoman(i.count)}</div>`:(i.count>1?`<div class="card-badge">x${i.count}</div>`:'');return`<div class="mini-card rarity-${rKey}${swordCls}" onclick="showNotif('${escapeHTML(i.name)}: ${escapeHTML(i.desc)}', '${i.icon}', 'normal', false)">${sheen}${badge}<div class="mini-card-art">${i.icon}</div><div class="mini-card-title">${i.name} ${label}</div></div>`;};
Object.values(playerInventory).forEach(i=>{d.innerHTML+=mk(i,coopMode?'(P1)':'');});
if(coopMode)Object.values(player2Inventory).forEach(i=>{d.innerHTML+=mk(i,'(P2)');});
}
function toggleDrawer(){let w=$('drawer-wrapper'),h=$('drawer-handle');if(w){if(w.classList.contains('open')){w.classList.remove('open');if(h)h.innerText='▲ Deck';}else{w.classList.add('open');if(h)h.innerText='▼ Deck';}}}

function triggerDeath(){
if(appState==='DYING'||appState==='DEAD')return;stopBlowoutMusic();appState='DYING';clearProjectiles();
if(bgmInterval){clearInterval(bgmInterval);bgmInterval=null;}if(deepBgmInterval){clearInterval(deepBgmInterval);deepBgmInterval=null;}
hideNotif();let ab=$('action-bar');if(ab)ab.style.display='none';let dw=$('drawer-wrapper');if(dw)dw.style.display='none';let cu=$('combo-ui');if(cu)cu.style.opacity=0;
['ability-btn-p1','ability-btn-p2','shrine-btn-p1','shrine-btn-p2','sleep-btn-p1','sleep-btn-p2'].forEach(id=>{let el=$(id);if(el)el.style.display='none';});
let vh=$('village-hud');if(vh)vh.style.display='none';let vc=$('village-coin-corner');if(vc)vc.style.display='none';
updateLuckBarUI();resize();
let dwv=$('ds-wave');if(dwv)dwv.innerText=wave;let dsk=$('ds-kills');if(dsk)dsk.innerText=kills;
let s=Math.floor((performance.now()-runStartTime)/1000),dst=$('ds-time');if(dst)dst.innerText=`${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;
if(!villageMode&&!isRunTainted)uploadScore();
let deathTitle=$('death-title'),deathSub=$('death-subtitle');if(deathTitle)deathTitle.innerText=villageMode?'VILLAGE FALLEN':'DEAD';if(deathSub)deathSub.innerText=villageMode?'THE VILLAGE WAS OVERRUN':'CHAOS CLAIMED YOU • COAL IN STOCKING';
localStorage.removeItem('lazySave');
setTimeout(()=>{playSFX('crack');shattered=true;screenShake=15;spawnJuice(player.x,player.y,'#339af0',30);spawnJuice(player.x,player.y,'#fff',20);if(coopMode){spawnJuice(player2.x,player2.y,'#e03131',30);spawnJuice(player2.x,player2.y,'#fff',20);}startSadJazzBGM();setTimeout(()=>{appState='DEAD';clearGamepadFocus();let dScreen=$('death-overlay');if(dScreen){dScreen.style.display='flex';void dScreen.offsetWidth;dScreen.classList.add('visible');}},2000);},1500);
}

function ensureVillageCoinCorner(){let vc=$('village-coin-corner');if(!vc&&wrapper){vc=document.createElement('div');vc.id='village-coin-corner';vc.innerHTML='🪙 <span id="village-coin-val">0</span>';wrapper.appendChild(vc);}return vc;}
function awardVillageCoins(count){if(villageMode&&count>0){villageCoins+=Math.max(0,Math.round(count*5*villageCoinMultiplier));updateVillageHUD();let vc=ensureVillageCoinCorner();if(vc){vc.classList.remove('coin-pop');void vc.offsetWidth;vc.classList.add('coin-pop');setTimeout(()=>vc.classList.remove('coin-pop'),180);}}}
function updateVillageHUD(){
let h=$('village-hud'),vc=ensureVillageCoinCorner();
if(!villageMode||appState==='MENU'||appState==='DEAD'||appState==='DYING'||appState==='WIN'){if(h)h.style.display='none';if(vc)vc.style.display='none';return;}
if(h){h.style.display='block';if(!h.dataset.v23clean){h.dataset.v23clean='1';h.innerHTML=`<div class="vh-bar-wrap"><div class="vh-crest"><svg viewBox="0 0 36 32" width="22" height="19"><path d="M4 15L18 4l14 11" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><polygon points="5,15 18,5 31,15" fill="#d62828"/><rect x="8" y="15" width="20" height="13" rx="2" fill="#fff3e0" stroke="#7f4f24" stroke-width="2"/><rect x="15" y="19" width="6" height="9" rx="2" fill="#7f4f24"/><rect x="10" y="18" width="4" height="4" rx="1" fill="#ffd43b"/><rect x="22" y="18" width="4" height="4" rx="1" fill="#ffd43b"/></svg></div><div id="village-health-track"><div id="village-health-fill"></div><div id="village-health-text">1500 / 1500 Village HP</div></div></div>`;}}
let txt=$('village-health-text'),fill=$('village-health-fill');
if(txt)txt.innerText=`🏘️ ${Math.ceil(villageHealth)} / ${villageMaxHealth} Village HP`;
if(fill){let pct=Math.max(0,100*villageHealth/villageMaxHealth);fill.style.width=pct+'%';fill.style.background=pct<30?'linear-gradient(90deg,#d62828,#ff4d4d)':(pct<60?'linear-gradient(90deg,#f77f00,#fcc419)':'linear-gradient(90deg,#2b8a3e,#40c057,#69db7c)');}
if(vc){vc.style.display='flex';let valEl=$('village-coin-val');if(valEl)valEl.innerText=villageCoins;}
}

const villagePerks=[
{id:'blade',icon:'⚔️',name:'Candy Cane Strength',desc:'+20% sword damage',cost:100},
{id:'speed',icon:'👟',name:'Swift Feet',desc:'+15% movement speed',cost:100},
{id:'guard',icon:'🏰',name:'Village Reinforcement',desc:'+200 maximum and current village HP',cost:200},
{id:'magnet',icon:'🪙',name:'Lucky Payout',desc:'+50% coins from zombie kills',cost:150},
{id:'regen',icon:'💚',name:'Warm Hearth',desc:'+0.25 player HP regenerated per second',cost:125}
];
function openVillageShop(){appState='VILLAGE_SHOP';clearProjectiles();stopBlowoutMusic();let ov=$('village-shop-overlay');if(ov)ov.style.display='flex';renderVillageShop();updateVillageHUD();}
function renderVillageShop(){let list=$('village-perk-list'),coins=$('village-coin-pill');if(coins)coins.innerText='🪙 '+villageCoins+' COINS';if(!list)return;list.innerHTML='';villagePerks.forEach(perk=>{let row=document.createElement('div');row.className='village-perk';let lvl=villagePerkLevels[perk.id]||0;row.innerHTML='<div style="font-size:25px;width:34px;text-align:center;">'+perk.icon+'</div><div class="perk-copy"><strong>'+perk.name+(lvl?' • Lv '+lvl:'')+'</strong><small>'+perk.desc+'</small></div><button '+(villageCoins<perk.cost?'disabled':'')+'>'+perk.cost+' 🪙</button>';row.querySelector('button').addEventListener('click',()=>buyVillagePerk(perk.id));list.appendChild(row);});}
function buyVillagePerk(id){let perk=villagePerks.find(p=>p.id===id);if(!perk||villageCoins<perk.cost)return;villageCoins-=perk.cost;villagePerkLevels[id]=(villagePerkLevels[id]||0)+1;if(id==='blade')player.damage=Math.round(player.damage*1.2);if(id==='speed')player.speed*=1.15;if(id==='guard'){villageMaxHealth+=200;villageHealth=Math.min(villageMaxHealth,villageHealth+200);}if(id==='magnet')villageCoinMultiplier+=0.5;if(id==='regen')player.regen+=0.25/60;playSFX('medkit');updateVillageHUD();renderVillageShop();}
function closeVillageShop(){let ov=$('village-shop-overlay');if(ov)ov.style.display='none';villageWaveStartHealth=villageHealth;startBlowoutMusic();startCountdown();}

function genMap(){
mapObjects=[];grassTufts=[];for(let i=0;i<3000;i++)grassTufts.push({x:Math.random()*ARENA_W,y:Math.random()*ARENA_H,type:Math.random()>0.5?1:2});
let attempts=0;while(mapObjects.length<100&&attempts<1500){attempts++;let type=['tree','pond','stone','bush'][Math.floor(Math.random()*4)],x=Math.random()*ARENA_W,y=Math.random()*ARENA_H,s=Math.random()*40+30;if(Math.hypot(x-ARENA_W/2,y-ARENA_H/2)<250)continue;let tooClose=false;for(let j=0;j<mapObjects.length;j++)if(Math.hypot(x-mapObjects[j].x,y-mapObjects[j].y)<150){tooClose=true;break;}if(!tooClose){let hRadius=0,yOff=0;if(type==='tree'){hRadius=s*0.2;yOff=s*0.8;}else if(type==='stone')hRadius=s*0.4;else if(type==='pond')hRadius=s*0.6;mapObjects.push({type,x,y,s,seed:Math.random()*100,hitRadius:hRadius,yOff:yOff});}}
}
function genVillageMap(){
mapObjects=[];grassTufts=[];for(let i=0;i<3600;i++)grassTufts.push({x:Math.random()*ARENA_W,y:Math.random()*ARENA_H,type:Math.random()>0.5?1:2});
for(let i=0;i<82;i++){let a=Math.random()*Math.PI*2,r=740+Math.random()*620;mapObjects.push({type:'tree',x:villageCenter.x+Math.cos(a)*r,y:villageCenter.y+Math.sin(a)*r,s:38+Math.random()*35,seed:Math.random()*100,hitRadius:0,yOff:0});}
const hpals=[{wall:'#f6e7cb',roof:'#b4232b',trim:'#7f4f24'},{wall:'#e8d7f1',roof:'#1b6b3a',trim:'#5c3a21'},{wall:'#fde2d2',roof:'#9b1b1b',trim:'#6f4e37'},{wall:'#dfece6',roof:'#c92a2a',trim:'#4a3525'}];
for(let i=0;i<12;i++){let a=i*Math.PI/6,r=340+(i%2)*65;mapObjects.push({type:'house',x:villageCenter.x+Math.cos(a)*r,y:villageCenter.y+Math.sin(a)*r,s:74,seed:i,pal:hpals[i%hpals.length],hitRadius:0,yOff:0});}
for(let i=0;i<8;i++){let a=i*Math.PI/4+0.25,r=240+(i%2)*35;mapObjects.push({type:'snowman',x:villageCenter.x+Math.cos(a)*r,y:villageCenter.y+Math.sin(a)*r,s:22,seed:i,hitRadius:0,yOff:0});}
for(let i=0;i<20;i++){let a=Math.random()*Math.PI*2,r=200+Math.random()*480;mapObjects.push({type:'tree',x:villageCenter.x+Math.cos(a)*r,y:villageCenter.y+Math.sin(a)*r,s:28+Math.random()*24,seed:Math.random()*100,hitRadius:0,yOff:0});}
for(let i=0;i<14;i++){let a=i*Math.PI/7,r=215;mapObjects.push({type:'lamp',x:villageCenter.x+Math.cos(a)*r,y:villageCenter.y+Math.sin(a)*r,s:20,seed:i,hitRadius:0,yOff:0});}
}

function resolveStaticCollision(m,o){if(o.hitRadius<=0)return;let dx=m.x-o.x,dy=m.y-(o.y+o.yOff),d=Math.hypot(dx,dy),min=(m.r||m.radius)+o.hitRadius;if(d<min&&d>0){let ov=min-d;m.x+=(dx/d)*ov;m.y+=(dy/d)*ov;}}
function spawnLightning(x1,y1,x2,y2){lightnings.push({x1,y1,x2,y2,life:10});}
function killZombie(z,p,j=6){if(z.dead)return;z.dead=true;kills++;if(p&&p.rudolphRevenge&&kills%5===0){reindeerBombs.push({x:z.x,y:z.y,remaining:180,radius:230,owner:p});spawnJuice(z.x,z.y,'#d62828',12);showNotif('🦌 REINDEER INCOMING!','🦌','urgent',false);}awardVillageCoins(1);addLuckKills(1);combo++;comboTimer=120;spawnJuice(z.x,z.y,z.c1,j);spawnOrbs(z.x,z.y,1);if(p&&p.vampire>0)p.hp=Math.min(p.maxHp,p.hp+p.vampire);updateUI();}

function spawnZombie(rnd=false){
let x,y,ang=Math.random()*Math.PI*2,fp=villageMode?villageCenter:player;
if(!villageMode&&coopMode&&player2.active&&!player2.dead&&(player.dead||Math.random()>0.5))fp=player2;
if(rnd){x=Math.random()*ARENA_W;y=Math.random()*ARENA_H;}else{let sd=villageMode?850+Math.random()*250:canvas.width/2+100;x=fp.x+Math.cos(ang)*sd;y=fp.y+Math.sin(ang)*sd;}
let l=Math.max(20,60-(wave*3)),hpMod=adminWeather?100:1,baseHp=(25+(wave*6)+(Math.floor(wave/5)*10))*hpMod;
let zSpd=1.1+(wave*0.05),zRad=14+Math.min(18,wave*0.16),c1=`hsl(${100+Math.random()*40}, 60%, ${l}%)`,c2=`hsl(${100+Math.random()*40}, 60%, ${l-15}%)`,zHp=baseHp,dmgMult=1,tier='green',r=Math.random();
if(wave>100){if(r<0.30)tier='red';else if(r<0.55)tier='orange';else if(r<0.80)tier='yellow';}else if(wave>75){if(r<0.32)tier='orange';else if(r<0.66)tier='yellow';}else if(wave>50&&r<0.48)tier='yellow';
if(tier==='yellow'){zHp=baseHp*3.5;dmgMult=1.5;zSpd*=1.1;zRad+=3;c1='#fcc419';c2='#e67700';}
else if(tier==='orange'){zHp=baseHp*7.5;dmgMult=2.1;zSpd*=1.16;zRad+=5;c1='#fd7e14';c2='#d9480f';}
else if(tier==='red'){zHp=baseHp*18;dmgMult=2.8;zSpd*=1.22;zRad+=8;c1='#e03131';c2='#861919';}
let sx=Math.max(30,Math.min(ARENA_W-30,x)),sy=Math.max(30,Math.min(ARENA_H-30,y));
enemies.push({x:sx,y:sy,r:zRad,spd:zSpd,hp:zHp,maxHp:zHp,dmgMult,tier,c1,c2,facing:Math.atan2(fp.y-sy,fp.x-sx),atk:0,seed:Math.random()*200,hit:0,dead:false,burn:0,slow:0,lightningAura:false,adminZombie:adminWeather});
}

function spawnPresent(){
let t=player;if(coopMode&&player2.active&&!player2.dead&&(player.dead||Math.random()>0.5))t=player2;
let ang=Math.random()*Math.PI*2,dist=120+Math.random()*280,px=Math.max(60,Math.min(ARENA_W-60,t.x+Math.cos(ang)*dist)),py=Math.max(60,Math.min(ARENA_H-60,t.y+Math.sin(ang)*dist));
const cols=[{box:'#d62828',ribbon:'#ffd43b'},{box:'#2b8a3e',ribbon:'#ff2a55'},{box:'#339af0',ribbon:'#ffffff'}];let pal=cols[Math.floor(Math.random()*cols.length)];
presents.push({x:px,y:py,dropZ:240,time:performance.now(),boxColor:pal.box,ribbonColor:pal.ribbon});
}
function rollPresentCard(){
let rH=Math.random();
if(rH<0.00025){let p=baseDeck.filter(c=>c.rarity==='Christmas');return{...p[Math.floor(Math.random()*p.length)]};}
if(rH<0.00125){let p=baseDeck.filter(c=>c.rarity==='REFRENCE (Christmas time)');return{...p[Math.floor(Math.random()*p.length)]};}
if(rH<0.00145){let p=baseDeck.filter(c=>c.rarity==='Reference');return{...p[Math.floor(Math.random()*p.length)]};}
if(rH<0.0022){let p=baseDeck.filter(c=>(c.rarity==='Christmas'||c.rarity==='CHRISTMAS SPECIAL')&&!c.luckyOnly);return{...p[Math.floor(Math.random()*p.length)]};}
let r=Math.random(),tr='Common';if(r<0.015)tr='Exotic';else if(r<0.040)tr='Astral';else if(r<0.080)tr='Mythical';else if(r<0.150)tr='Legendary';else if(r<0.300)tr='Rare';else if(r<0.580)tr='Uncommon';
if(tr==='Exotic')return rollExoticCard(false);
let p=baseDeck.filter(c=>c.rarity===tr&&!c.luckyOnly);return{...p[Math.floor(Math.random()*p.length)]};
}

function spawnJuice(x,y,c,cnt){for(let i=0;i<cnt;i++)particles.push({x,y,vx:(Math.random()-0.5)*7,vy:(Math.random()-0.5)*7,r:Math.random()*3+1,a:1,decay:0.15,c});}
function spawnDmg(x,y,amt){damageTexts.push({x:x+(Math.random()*20-10),y:y-20,v:amt,a:1,scale:1.5});}
function spawnSlash(x,y,ang){slashes.push({x,y,ang,life:1.0});}
function spawnOrbs(x,y,cnt){for(let i=0;i<cnt;i++)orbs.push({x,y,vx:(Math.random()-0.5)*5,vy:(Math.random()-0.5)*5,life:300});}
function collide(a,b){let dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy),min=(a.r||a.radius)+(b.r||b.radius);if(d<min&&d>0){let o=(min-d)/2,nx=dx/d,ny=dy/d;a.x+=nx*o;a.y+=ny*o;b.x-=nx*o;b.y-=ny*o;}}
function distSeg(px,py,x1,y1,x2,y2){let l2=(x2-x1)**2+(y2-y1)**2;if(!l2)return Math.hypot(px-x1,py-y1);let t=Math.max(0,Math.min(1,((px-x1)*(x2-x1)+(py-y1)*(y2-y1))/l2));return Math.hypot(px-(x1+t*(x2-x1)),py-(y1+t*(y2-y1)));}

function executeGlobalAction(act){
if(act==='god')return;isRunTainted=true;
if(typeof act==='string'&&act.startsWith('giveGlobal:')){let cid=act.split(':')[1],c=baseDeck.find(x=>x.id===cid);if(c){c.do(player);addCard(c,1);if(coopMode&&player2.active){c.do(player2);addCard(c,2);}showNotif("Global Admin Gift: "+c.name,c.icon,"urgent");checkAbilityUI();updateUI();}return;}
if(act==='spawn20'){for(let i=0;i<20;i++)spawnZombie(true);updateUI();}
if(act==='killall'){enemies.forEach(z=>spawnJuice(z.x,z.y,'#40c057',4));kills+=enemies.length;enemies=[];updateUI();}
if(act==='skip10'){wave+=9;enemies.forEach(z=>spawnJuice(z.x,z.y,'#40c057',4));kills+=enemies.length;enemies=[];updateUI();}
if(act==='max'){let aw=baseDeck.find(c=>c.id==='admin_awake');aw.do(player);if(coopMode&&player2.active)aw.do(player2);updateUI();showNotif("MAX STATS APPLIED","🚀","urgent");}
if(act==='weather'){adminWeather=!adminWeather;if(adminWeather){startDeepJazzBGM();showNotif("ADMIN WEATHER ON","🌩️","urgent");}else{startBlowoutMusic();showNotif("ADMIN WEATHER OFF","☀️","normal");}}
if(act==='adminDrop'){
zombiesToSpawn=0;isSpawning=false;clearProjectiles();enemies.forEach(z=>spawnJuice(z.x,z.y,'#40c057',4));kills+=enemies.length;awardVillageCoins(enemies.length);enemies=[];updateUI();
appState='DRAFT';isLuckyDraft=false;let dr=$('draft-overlay');if(dr)dr.style.display='flex';p1Drafted=false;p2Drafted=(!coopMode||!player2.active);
let t1=$('draft-title-p1');if(t1){t1.innerText="ADMIN SPAWNED AN ADMIN CARD";t1.style.color="var(--danger)";t1.style.textShadow="0 0 20px rgba(224,49,49,0.8)";}
if(coopMode&&player2.active){let da2=$('draft-p2-area');if(da2)da2.style.display='flex';let t2=$('draft-title-p2');if(t2){t2.innerText="ADMIN SPAWNED AN ADMIN CARD";t2.style.color="var(--danger)";t2.style.textShadow="0 0 20px rgba(224,49,49,0.8)";}}else{let da2=$('draft-p2-area');if(da2)da2.style.display='none';}
let chosen,r=Math.random();if(r<0.12)chosen=baseDeck.find(c=>c.id==='admin_output');else if(r<0.56)chosen=baseDeck.find(c=>c.id==='admin_awake');else chosen=baseDeck.find(c=>c.id==='admin_sword');
const cont1=$('draft-container-p1');if(cont1){cont1.innerHTML='';renderCards([chosen],cont1,player,1,true);}
const cont2=$('draft-container-p2');if(cont2){cont2.innerHTML='';if(coopMode&&player2.active)renderCards([chosen],cont2,player2,2,true);}
}
}

function openAuth(){if(admin.sessionVerified){if(appState==='PLAY'||appState==='COUNTDOWN'){player.prevAppState=appState;appState='PAUSED';}let ap=$('admin-panel');if(ap)ap.style.display='flex';return;}if(appState==='PLAY'||appState==='COUNTDOWN'){player.prevAppState=appState;appState='PAUSED';}let au=$('admin-auth');if(au)au.style.display='flex';let ai=$('auth-input');if(ai)ai.value='';}
function cancelAuth(){closeOverlay('admin-auth');if(appState==='PAUSED')appState=player.prevAppState||'PLAY';}
function closeAdminPanel(){closeOverlay('admin-panel');if(appState==='PAUSED')appState=player.prevAppState||'PLAY';}
function checkAuth(){let ai=$('auth-input');if(ai&&ai.value==="0313"){admin.unlocked=true;admin.sessionVerified=true;closeOverlay('admin-auth');let ap=$('admin-panel');if(ap)ap.style.display='flex';adminAction('killall');}else{alert("Access Denied");}}
function sendAdminChat(){let aci=$('admin-chat-input');if(!aci||!aci.value)return;if(db)db.collection('admin_chat').add({msg:aci.value,time:firebase.firestore.FieldValue.serverTimestamp()});aci.value='';showNotif("Broadcast Sent","✅","normal");}
function adminAction(act){
if(act==='god'){admin.god=!admin.god;let bg=$('btn-god');if(bg)bg.innerText=admin.god?"😇 God Mode (Local): On":"😇 God Mode (Local): Off";return;}
if(act==='giveSpecific'){let val=$('admin-specific-card').value,c=baseDeck.find(x=>x.id===val);if(c){c.do(player);addCard(c,1);if(coopMode&&player2.active){c.do(player2);addCard(c,2);}showNotif("Admin granted (Self): "+c.name,c.icon,"urgent");checkAbilityUI();updateUI();}return;}
if(act==='giveGlobal'){let val=$('admin-global-card').value;if(db)db.collection('admin_actions').add({act:'giveGlobal:'+val,time:firebase.firestore.FieldValue.serverTimestamp()});else executeGlobalAction('giveGlobal:'+val);closeAdminPanel();return;}
if(db)db.collection('admin_actions').add({act:act,time:firebase.firestore.FieldValue.serverTimestamp()});closeAdminPanel();
}

canvas.addEventListener('touchstart',e=>{if(appState!=='PLAY'&&appState!=='COUNTDOWN')return;let t=e.changedTouches[0];if(!touch.active){touch.active=true;touch.id=t.identifier;let r=canvas.getBoundingClientRect();touch.sx=t.clientX-r.left;touch.sy=t.clientY-r.top;touch.cx=touch.sx;touch.cy=touch.sy;}},{passive:true});
canvas.addEventListener('touchmove',e=>{for(let i=0;i<e.touches.length;i++){if(touch.active&&e.touches[i].identifier===touch.id){let r=canvas.getBoundingClientRect();touch.cx=e.touches[i].clientX-r.left;touch.cy=e.touches[i].clientY-r.top;let l=Math.hypot(touch.cx-touch.sx,touch.cy-touch.sy)||1;moveVec.x=(touch.cx-touch.sx)/l;moveVec.y=(touch.cy-touch.sy)/l;}}},{passive:true});
window.addEventListener('touchend',e=>{for(let i=0;i<e.changedTouches.length;i++)if(touch.active&&e.changedTouches[i].identifier===touch.id){touch.active=false;moveVec={x:0,y:0};}});

function processGamepadSignals(){
const padsArray=Array.from(navigator.getGamepads()).filter(p=>p!==null);let p1=padsArray[0],ctrl2=padsArray[1];
if(coopMode&&!player2.active&&(appState==='PLAY'||appState==='COUNTDOWN')&&ctrl2&&(ctrl2.buttons[0].pressed||ctrl2.buttons[9].pressed)){player2.active=true;player2.dead=false;player2.hp=player2.maxHp;player2.x=player.x+50;player2.y=player.y;playSFX('medkit');updateUI();gpCooldown=30;return;}
if(p1){document.body.classList.add('gamepad-connected');if(appState==='PLAY'||appState==='COUNTDOWN'){let lx=p1.axes[0],ly=p1.axes[1];if(Math.abs(lx)>0.18||Math.abs(ly)>0.18){moveVec.x=lx;moveVec.y=ly;}else if(!touch.active)moveVec={x:0,y:0};}}else document.body.classList.remove('gamepad-connected');
if(coopMode&&player2.active&&ctrl2&&(appState==='PLAY'||appState==='COUNTDOWN')){let lx2=ctrl2.axes[0],ly2=ctrl2.axes[1];if(Math.abs(lx2)>0.18||Math.abs(ly2)>0.18){moveVecP2.x=lx2;moveVecP2.y=ly2;}else moveVecP2={x:0,y:0};}
if(gpCooldown>0){gpCooldown--;return;}
let pno=$('patchnotes-overlay'),lbo=$('leaderboard-overlay'),mo=$('mode-overlay'),no=$('name-overlay'),ap=$('admin-panel'),au=$('admin-auth');
if(p1&&p1.buttons[1].pressed){
if(ap&&ap.style.display==='flex'){closeAdminPanel();gpCooldown=25;return;}
if(au&&au.style.display==='flex'){cancelAuth();gpCooldown=25;return;}
if(pno&&pno.style.display==='flex'){closeOverlay('patchnotes-overlay');gpCooldown=25;return;}
if(lbo&&lbo.style.display==='flex'){closeOverlay('leaderboard-overlay');gpCooldown=25;return;}
if(no&&no.style.display==='flex'){closeOverlay('name-overlay');if(mo)mo.style.display='flex';gpCooldown=25;return;}
if(mo&&mo.style.display==='flex'){closeOverlay('mode-overlay');gpCooldown=25;return;}
}
let selector='';
if(appState==='MENU')selector=(pno&&pno.style.display==='flex')?'#patchnotes-overlay .btn':((lbo&&lbo.style.display==='flex')?'#leaderboard-overlay .btn':((no&&no.style.display==='flex')?'#name-overlay .btn':((mo&&mo.style.display==='flex')?'#mode-overlay .btn':'#menu-buttons .btn:not(.btn-disabled)')));
else if(appState==='DEAD')selector='#death-overlay .btn';else if(appState==='WIN')selector='#win-overlay .btn';else if(appState==='PAUSED')selector='#pause-overlay .btn';
if(selector!==''&&p1){
let buttons=Array.from(document.querySelectorAll(selector)).filter(b=>b.offsetParent!==null);
if(buttons.length>0){
let cf=Math.max(0,buttons.findIndex(b=>b.classList.contains('gamepad-focus'))),moved=false,ly=p1.axes[1];
if(ly>0.5||p1.buttons[13].pressed){cf++;moved=true;}else if(ly<-0.5||p1.buttons[12].pressed){cf--;moved=true;}
if(moved){cf=Math.max(0,Math.min(buttons.length-1,cf));buttons.forEach(b=>b.classList.remove('gamepad-focus'));buttons[cf].classList.add('gamepad-focus');gpCooldown=15;}
if(p1.buttons[0].pressed){buttons[cf].click();gpCooldown=30;}
}
}
if(appState==='DRAFT'){
let c1=document.querySelectorAll('.draft-card-p1'),c2=document.querySelectorAll('.draft-card-p2');
if(p1&&!p1Drafted&&c1.length>=3){if(p1.buttons[2].pressed){c1[0].click();gpCooldown=30;}else if(p1.buttons[3].pressed){c1[1].click();gpCooldown=30;}else if(p1.buttons[0].pressed){c1[2].click();gpCooldown=30;}}
if(ctrl2&&!p2Drafted&&c2.length>=3){if(ctrl2.buttons[2].pressed){c2[0].click();gpCooldown=30;}else if(ctrl2.buttons[3].pressed){c2[1].click();gpCooldown=30;}else if(ctrl2.buttons[0].pressed){c2[2].click();gpCooldown=30;}}
if(p1&&!p1Drafted&&c1.length===1&&p1.buttons[0].pressed){c1[0].click();gpCooldown=30;}
if(ctrl2&&!p2Drafted&&c2.length===1&&ctrl2.buttons[0].pressed){c2[0].click();gpCooldown=30;}
}
if(p1){
if(p1.buttons[9].pressed&&(appState==='PLAY'||appState==='COUNTDOWN'||appState==='PAUSED')){togglePause();gpCooldown=45;}
if(p1.buttons[12].pressed&&(appState==='PLAY'||appState==='COUNTDOWN')){let w=$('drawer-wrapper');if(w&&!w.classList.contains('open'))toggleDrawer();gpCooldown=20;}
if(p1.buttons[1].pressed&&(appState==='PLAY'||appState==='COUNTDOWN')){let w=$('drawer-wrapper');if(w&&w.classList.contains('open'))toggleDrawer();gpCooldown=20;}
if(p1.buttons[5].pressed&&appState==='PLAY'){triggerWhisper(player);gpCooldown=20;}
if(p1.buttons[4].pressed&&appState==='PLAY'){triggerLuckyShrine(player);gpCooldown=20;}
}
if(coopMode&&player2.active&&ctrl2){
if(ctrl2.buttons[9].pressed&&(appState==='PLAY'||appState==='COUNTDOWN'||appState==='PAUSED')){togglePause();gpCooldown=45;}
if(ctrl2.buttons[1].pressed&&(appState==='PLAY'||appState==='COUNTDOWN')){let w=$('drawer-wrapper');if(w&&w.classList.contains('open'))toggleDrawer();gpCooldown=20;}
if(ctrl2.buttons[5].pressed&&appState==='PLAY'){triggerWhisper(player2);gpCooldown=20;}
if(ctrl2.buttons[4].pressed&&appState==='PLAY'){triggerLuckyShrine(player2);gpCooldown=20;}
}
}

function update(){
frameCount++;processGamepadSignals();
[player,player2].forEach(p=>{if(p.abilityCooldown>0)p.abilityCooldown--;});if(frameCount%6===0)checkAbilityUI();
if(appState==='PLAY'){
for(let i=nutcrackerSoldiers.length-1;i>=0;i--){
const n=nutcrackerSoldiers[i];n.life--;n.anim=(n.anim||0)+0.22;
if(!n.owner||n.owner.dead||n.life<=0){nutcrackerSoldiers.splice(i,1);continue;}
if(n.phase<48){
n.phase++;
n.angle+=0.16;
n.x=n.owner.x+Math.cos(n.angle)*Math.max(30,42-n.phase*0.18);
n.y=n.owner.y+Math.sin(n.angle)*Math.max(30,42-n.phase*0.18);
continue;
}
if(!n.target||n.target.dead)n.target=enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-n.x,a.y-n.y)-Math.hypot(b.x-n.x,b.y-n.y))[0]||null;
if(!n.target)continue;
const dx=n.target.x-n.x,dy=n.target.y-n.y,dist=Math.hypot(dx,dy)||1;
n.angle=Math.atan2(dy,dx);
if(dist<22){
n.target.hp-=50;n.target.hit=10;spawnDmg(n.target.x,n.target.y,50);spawnJuice(n.target.x,n.target.y,'#ffd43b',7);
if(n.target.hp<=0&&!n.target.dead)killZombie(n.target,n.owner);
nutcrackerSoldiers.splice(i,1);
}else{n.x+=dx/dist*n.speed;n.y+=dy/dist*n.speed;}
}
}else if(appState==='MENU'||appState==='DEAD'||appState==='DYING'||appState==='WIN'){nutcrackerSoldiers=[];}

if(appState==='PLAY'){for(let i=reindeerBombs.length-1;i>=0;i--){const bomb=reindeerBombs[i];bomb.remaining--;if(bomb.remaining<=0){shockwaves.push({x:bomb.x,y:bomb.y,r:18,maxR:bomb.radius,color:'#ff6b35',alpha:1});spawnJuice(bomb.x,bomb.y,'#ff922b',55);spawnJuice(bomb.x,bomb.y,'#ffd43b',35);screenShake=Math.max(screenShake,9);playSFX('crack');enemies.forEach(z=>{if(!z.dead&&Math.hypot(z.x-bomb.x,z.y-bomb.y)<=bomb.radius){const dmg=650+(bomb.owner?.damage||0)*1.5;z.hp-=dmg;z.hit=18;spawnDmg(z.x,z.y,Math.round(dmg));if(z.hp<=0)killZombie(z,bomb.owner,10);}});reindeerBombs.splice(i,1);}}}
enemies.forEach(z=>{if(z.sleep>0)z.sleep--;});
if(appState!=='DYING'&&appState!=='DEAD'&&appState!=='WIN'&&appState!=='PAUSED'){
let gust=Math.sin(frameCount*0.015)*1.8-1.2;
snowflakes.forEach(sf=>{
let sway=Math.sin(frameCount*0.045+sf.phase+sf.y*0.012)*(sf.layer===2?1.5:0.7);
sf.x+=sf.vx+gust*(0.4+sf.layer*0.45)+sway;sf.y+=sf.vy;
if(sf.y>canvas.height+8){sf.y=-8;sf.x=Math.random()*(canvas.width+120);}
if(sf.x>canvas.width+12)sf.x=-12;if(sf.x<-12)sf.x=canvas.width+12;
});
windStreaks.forEach(ws=>{ws.x-=ws.spd;ws.y+=ws.spd*0.22;if(ws.x<-ws.len-20){ws.x=canvas.width+40;ws.y=Math.random()*canvas.height;}if(ws.y>canvas.height+30){ws.y=-20;ws.x=Math.random()*canvas.width;}});
if(villageMode&&frameCount%18===0){
mapObjects.forEach(o=>{if(o.type==='house'&&Math.random()<0.45)smokePuffs.push({x:o.x+o.s*0.26,y:o.y-o.s*0.78,vx:-0.45+(Math.random()-0.5)*0.3,vy:-0.8-Math.random()*0.5,r:4+Math.random()*3,a:0.48});});
if(Math.random()<0.7)smokePuffs.push({x:villageCenter.x+56,y:villageCenter.y-118,vx:-0.5,vy:-0.9,r:6,a:0.55});
}
for(let i=smokePuffs.length-1;i>=0;i--){let sp=smokePuffs[i];sp.x+=sp.vx+Math.sin(frameCount*0.05+i)*0.2;sp.y+=sp.vy;sp.r+=0.08;sp.a-=0.004;if(sp.a<=0)smokePuffs.splice(i,1);}
}
if(appState==='MENU'||appState==='DYING'||appState==='DEAD'||appState==='PAUSED'||appState==='WIN'){if(appState==='MENU'){cam.x+=0.4;cam.y+=0.4;if(cam.x>ARENA_W-canvas.width)cam.x=0;if(cam.y>ARENA_H-canvas.height)cam.y=0;}if(appState==='DYING'){if(screenShake>0)screenShake*=0.8;for(let i=particles.length-1;i>=0;i--){particles[i].x+=particles[i].vx;particles[i].y+=particles[i].vy;particles[i].a-=particles[i].decay;if(particles[i].a<=0)particles.splice(i,1);}}return;}

for(let i=shockwaves.length-1;i>=0;i--){let sw=shockwaves[i];sw.r+=(sw.maxR-sw.r)*0.22+3;sw.alpha-=0.05;if(sw.alpha<=0||sw.r>=sw.maxR)shockwaves.splice(i,1);}
for(let i=chromebookDrops.length-1;i>=0;i--){let cb=chromebookDrops[i];cb.dropY*=0.68;cb.life--;if(cb.life<=0)chromebookDrops.splice(i,1);}

if(appState==='PLAY'||appState==='COUNTDOWN'){
if(!player.dead&&Math.hypot(moveVec.x,moveVec.y)>0){player.x+=moveVec.x*player.speed;player.y+=moveVec.y*player.speed;player.facing=Math.atan2(moveVec.y,moveVec.x);if(frameCount%4===0)playerTrail.push({x:player.x,y:player.y,a:0.4,color:'#339af0'});}
if(!player.dead)player.rot+=Math.min(0.30,admin.overclock?player.rotSpd*1.8:player.rotSpd);
if(coopMode&&player2.active&&!player2.dead){if(Math.hypot(moveVecP2.x,moveVecP2.y)>0){player2.x+=moveVecP2.x*player2.speed;player2.y+=moveVecP2.y*player2.speed;player2.facing=Math.atan2(moveVecP2.y,moveVecP2.x);if(frameCount%4===0)playerTrail.push({x:player2.x,y:player2.y,a:0.4,color:'#fa5252'});}player2.rot+=Math.min(0.30,admin.overclock?player2.rotSpd*1.8:player2.rotSpd);}
if(coopMode&&player2.active&&!player.dead&&!player2.dead)collide(player,player2);
mapObjects.forEach(o=>{if(o.type==='bush')return;if(!player.dead)resolveStaticCollision(player,o);if(coopMode&&player2.active&&!player2.dead)resolveStaticCollision(player2,o);});

[player,player2].forEach((p,idx)=>{
if(p.shrine&&p.shrine.cooldown>0&&!p.dead){p.shrine.cooldown--;if(p.shrine.cooldown%60===0)checkAbilityUI();}
if(p.shadowMode>0&&!p.dead)p.shadowMode--;
if(p.chronos&&!p.dead){p.chronosTimer++;let cd=Math.max(600,1200-((p.chronosLvl||1)-1)*180);if(p.chronosTimer>=cd){let dur=120+((p.chronosLvl||1)-1)*30;enemies.forEach(z=>z.freeze=dur);shockwaves.push({x:p.x,y:p.y,r:p.radius,maxR:340,color:'#74c0fc',alpha:0.9});playSFX('orb');p.chronosTimer=0;showNotif("TIME FROZEN","⏳","urgent",false);}}
if(p.barrier&&!p.dead){
p.barrierTimer++;
if(p.barrierState==='active'&&p.barrierTimer>=600){p.barrierState='collapsing';p.barrierTimer=0;p.barrierTargetRadius=p.radius+20;p.barrierColor='#ff2a55';}
else if(p.barrierState==='collapsing'){if(Math.abs(p.barrierRadius-p.barrierTargetRadius)<2){p.barrierState='collapsed';p.barrierTimer=0;}}
else if(p.barrierState==='collapsed'&&p.barrierTimer>=360){
p.barrierState='expanding';p.barrierTimer=0;playSFX('crack');screenShake=6;p.barrierTargetRadius=p.radius+95+((p.barrierLvl||1)-1)*20;p.barrierColor='#0dcaf0';
shockwaves.push({x:p.x,y:p.y,r:p.radius,maxR:p.barrierTargetRadius+45,color:'#0dcaf0',alpha:0.95});
enemies.forEach(z=>{let d=Math.hypot(z.x-p.x,z.y-p.y);if(d<p.barrierTargetRadius+40&&!z.dead){let k=Math.atan2(z.y-p.y,z.x-p.x),push=(p.barrierTargetRadius+40)-d;z.x+=Math.cos(k)*push;z.y+=Math.sin(k)*push;spawnJuice(z.x,z.y,'#0dcaf0',2);}});
}
else if(p.barrierState==='expanding'){if(Math.abs(p.barrierRadius-p.barrierTargetRadius)<2){p.barrierState='active';p.barrierTimer=0;}}
p.barrierRadius+=(p.barrierTargetRadius-p.barrierRadius)*0.05;
}
if(p.brayden&&!p.dead){
let isP2=idx===1,moving=isP2?Math.hypot(moveVecP2.x,moveVecP2.y)>0:Math.hypot(moveVec.x,moveVec.y)>0;
if(moving){p.braydenTimer++;if(p.braydenTimer>=42){p.braydenTimer=0;playSFX('crack');screenShake=Math.max(screenShake,2.8);spawnJuice(p.x,p.y+p.radius,'#fcc419',14);shockwaves.push({x:p.x,y:p.y,r:p.radius,maxR:p.radius+155,color:'#fcc419',alpha:0.9});let stDmg=260*(p.braydenLvl||1)+Math.floor(p.damage*0.5);enemies.forEach(z=>{if(Math.hypot(z.x-p.x,z.y-p.y)<p.radius+145&&!z.dead){z.hp-=stDmg;z.hit=10;spawnJuice(z.x,z.y,'#fff',2);spawnDmg(z.x,z.y,stDmg);let k=Math.atan2(z.y-p.y,z.x-p.x);z.x+=Math.cos(k)*38;z.y+=Math.sin(k)*38;if(z.hp<=0)killZombie(z,p);}});}}else p.braydenTimer=0;
}
if(p.active&&!p.dead&&p.chromebook&&appState==='PLAY'){
p.chromebookTimer=(p.chromebookTimer||0)+1;const se=Math.max(24,48-((p.chromebookLvl||1)-1)*4);
if(p.chromebookTimer>=se&&enemies.length){p.chromebookTimer=0;const targets=enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y)).slice(0,Math.min(3+(p.chromebookLvl||1),enemies.length));targets.forEach(z=>{z.hp-=20;z.hit=8;z.freeze=Math.max(z.freeze||0,18+((p.chromebookLvl||1)-1)*8);chromebookDrops.push({x:z.x,y:z.y,dropY:-75,life:22,tilt:(Math.random()-0.5)*0.5});spawnJuice(z.x,z.y,'#8fd3ff',8);spawnDmg(z.x,z.y,20);if(z.hp<=0&&!z.dead)killZombie(z,p);});}
}
if(p.active&&!p.dead&&p.nutcrackerArmy&&appState==='PLAY'){
p.nutcrackerTimer=(p.nutcrackerTimer||0)+1;
if(p.nutcrackerTimer>=300){
p.nutcrackerTimer=0;
const a=Math.random()*Math.PI*2;
nutcrackerSoldiers.push({x:p.x+Math.cos(a)*18,y:p.y+Math.sin(a)*18,owner:p,phase:0,angle:a,target:null,life:360,speed:6.2,anim:0});
spawnJuice(p.x,p.y,'#ffd43b',10);
}
}

if(p.active&&!p.dead&&p.aceCards&&appState==='PLAY'){
p.aceTimer=(p.aceTimer||0)+1;let fireCd=Math.max(5,18-((p.aceLvl||1)-1)*4);
if(p.aceTimer>=fireCd&&enemies.length>0&&shotCards.length<80){p.aceTimer=0;let best=null,bestD=Infinity;enemies.forEach(z=>{if(!z.dead){let d=Math.hypot(z.x-p.x,z.y-p.y);if(d<bestD){bestD=d;best=z;}}});if(best){let baseAim=Math.atan2(best.y-p.y,best.x-p.x),spreadCount=Math.min(5,1+Math.floor((p.aceLvl||1)/2));for(let scI=0;scI<spreadCount;scI++){let offset=(scI-(spreadCount-1)/2)*0.16,aim=baseAim+offset,sIdx=Math.floor(Math.random()*4);shotCards.push({x:p.x,y:p.y,vx:Math.cos(aim)*14,vy:Math.sin(aim)*14,spin:aim,sIdx,red:sIdx===1||sIdx===2,dmg:Math.max(420,Math.floor(p.damage*1.5)),owner:p,pierce:3+(p.aceLvl||1),hitIds:[],life:75});}playTone(900+Math.random()*200,'triangle',0.05,0.05);}}
}
if(p.active&&!p.dead&&p.starfall&&appState==='PLAY'){
p.starfallTimer=(p.starfallTimer||0)+1;let cd=Math.max(14,34-((p.starfallLvl||1)-1)*5);
if(p.starfallTimer>=cd&&enemies.length>0&&starBolts.length<40){p.starfallTimer=0;let count=1+(p.starfallLvl||1),sorted=enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));for(let s=0;s<Math.min(count,sorted.length);s++){let tgt=sorted[s],aim=Math.atan2(tgt.y-p.y,tgt.x-p.x);starBolts.push({x:p.x,y:p.y,vx:Math.cos(aim)*11,vy:Math.sin(aim)*11,target:tgt,owner:p,dmg:Math.floor(150*(p.starfallLvl||1)+p.damage*0.45),life:90});}playTone(1100,'sine',0.08,0.05);}
}
if(p.active&&!p.dead&&p.frostNova&&appState==='PLAY'){
p.frostNovaTimer=(p.frostNovaTimer||0)+1;let maxRing=200+((p.frostNovaLvl||1)-1)*35;
if(p.frostNovaRing>0){p.frostNovaRing+=14;if(p.frostNovaRing>maxRing)p.frostNovaRing=0;}
if(p.frostNovaTimer>=180){p.frostNovaTimer=0;p.frostNovaRing=p.radius+10;playTone(520,'triangle',0.25,0.08,true);let fDmg=180*(p.frostNovaLvl||1)+Math.floor(p.damage*0.35);enemies.forEach(z=>{if(!z.dead&&Math.hypot(z.x-p.x,z.y-p.y)<maxRing){z.hp-=fDmg;z.hit=10;z.freeze=Math.max(z.freeze||0,75+(p.frostNovaLvl||1)*15);z.slow=180;spawnDmg(z.x,z.y,fDmg);spawnJuice(z.x,z.y,'#a5d8ff',4);let k=Math.atan2(z.y-p.y,z.x-p.x);z.x+=Math.cos(k)*26;z.y+=Math.sin(k)*26;if(z.hp<=0)killZombie(z,p);}});}
}
if(p.active&&!p.dead&&p.santaMech&&appState==='PLAY'){
p.santaTimer++;if(p.santaTimer>=28&&enemies.length>0){p.santaTimer=0;let sorted=enemies.filter(z=>!z.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));if(sorted.length>0){let mDmg=Math.max(1500,Math.floor(p.damage)),volleys=1+(p.santaLvl||1);for(let s=0;s<volleys;s++){let tgt=sorted[Math.min(s,sorted.length-1)],sideAng=p.facing+(s%2===0?-Math.PI/2:Math.PI/2),sx=p.x+Math.cos(sideAng)*(p.radius*0.85),sy=p.y+Math.sin(sideAng)*(p.radius*0.85),aim=Math.atan2(tgt.y-sy,tgt.x-sx);missiles.push({x:sx,y:sy,vx:Math.cos(aim)*10,vy:Math.sin(aim)*10,ang:aim,target:tgt,owner:p,dmg:mDmg,life:160});}playTone(220,'triangle',0.12,0.08,true);}}
}
if(p.active&&!p.dead&&p.hasMochadaShin&&!p.mochadaCutsceneUsed&&combo>=10){p.mochadaCutsceneUsed=true;p.count=Math.max(p.count,3);let cuts=[];for(let ci=0;ci<7;ci++)cuts.push({triggerAt:195-ci*14,ang:(Math.random()-0.5)*1.4,xOff:Math.random(),yOff:Math.random()});mochadaCutscene={active:true,timer:240,owner:idx+1,cuts};if(audioCtx){playTone(110,'sawtooth',1.8,0.28,true);playTone(440,'sine',0.4,0.12,true);}}
});
if(mochadaCutscene.active){
mochadaCutscene.timer--;
if(audioCtx&&mochadaCutscene.cuts)mochadaCutscene.cuts.forEach(c=>{if(mochadaCutscene.timer===c.triggerAt)playTone(680+Math.random()*320,'triangle',0.12,0.22,true);});
if(mochadaCutscene.timer===88){screenShake=22;playSFX('crack');if(audioCtx)playTone(900,'square',0.45,0.35,true);if(enemies.length>0){enemies.forEach(z=>{spawnJuice(z.x,z.y,'#fff',6);spawnJuice(z.x,z.y,'#e03131',6);spawnSlash(z.x,z.y,Math.random()*Math.PI*2);});kills+=enemies.length;awardVillageCoins(enemies.length);addLuckKills(enemies.length);combo+=enemies.length;comboTimer=150;enemies=[];updateUI();}}
if(mochadaCutscene.timer<=0)mochadaCutscene.active=false;
}
}

if(appState==='COUNTDOWN'&&coopMode&&player2.active){
if(player2.dead&&!player.dead&&Math.hypot(player.x-player2.x,player.y-player2.y)<120){player2.reviveTimer++;if(player2.reviveTimer>=180){player2.dead=false;player2.hp=player2.maxHp*0.5;player2.reviveTimer=0;spawnJuice(player2.x,player2.y,'#40c057',15);playSFX('medkit');updateUI();spawnDmg(player2.x,player2.y,"Revived Successfully!");}}else player2.reviveTimer=0;
if(player.dead&&!player2.dead&&Math.hypot(player.x-player2.x,player.y-player2.y)<120){player.reviveTimer++;if(player.reviveTimer>=180){player.dead=false;player.hp=player.maxHp*0.5;player.reviveTimer=0;spawnJuice(player.x,player.y,'#40c057',15);playSFX('medkit');updateUI();spawnDmg(player.x,player.y,"Revived Successfully!");}}else player.reviveTimer=0;
}

if(appState==='PLAY'){
if(screenShake>0)screenShake*=0.8;if(comboTimer>0){comboTimer--;if(comboTimer===0){combo=0;updateUI();}}
if(player.hitFlash>0)player.hitFlash--;if(coopMode&&player2.hitFlash>0)player2.hitFlash--;
if(!player.dead&&player.regen>0&&player.hp<player.maxHp){player.hp=Math.min(player.maxHp,player.hp+player.regen);if(frameCount%30===0)updateUI();}
if(coopMode&&player2.active&&!player2.dead&&player2.regen>0&&player2.hp<player2.maxHp){player2.hp=Math.min(player2.maxHp,player2.hp+player2.regen);if(frameCount%30===0)updateUI();}
if(isSpawning&&zombiesToSpawn>0){spawnTimer++;if(spawnTimer>=6){spawnZombie();updateUI();zombiesToSpawn--;spawnTimer=0;if(zombiesToSpawn<=0)isSpawning=false;}}

let now=performance.now();
if(now-lastMedkitTime>MEDKIT_INTERVAL){medkits.push({x:50+Math.random()*(ARENA_W-100),y:50+Math.random()*(ARENA_H-100),time:now});lastMedkitTime=now;}
for(let i=medkits.length-1;i>=0;i--)if(now-medkits[i].time>180000)medkits.splice(i,1);

if(now-lastPresentTime>PRESENT_INTERVAL){spawnPresent();lastPresentTime=now;}
for(let i=presents.length-1;i>=0;i--){
let pr=presents[i];if(pr.dropZ>0){pr.dropZ=Math.max(0,pr.dropZ-6);if(pr.dropZ===0)spawnJuice(pr.x,pr.y,'#ffd43b',8);}else if(now-pr.time>180000){presents.splice(i,1);continue;}
if(pr.dropZ<=0){let taker=null,takerId=1;if(!player.dead&&Math.hypot(player.x-pr.x,player.y-pr.y)<player.radius+20){taker=player;takerId=1;}else if(coopMode&&player2.active&&!player2.dead&&Math.hypot(player2.x-pr.x,player2.y-pr.y)<player2.radius+20){taker=player2;takerId=2;}if(taker){playSFX('medkit');spawnJuice(pr.x,pr.y,pr.boxColor,12);spawnJuice(pr.x,pr.y,'#ffd43b',10);let roll=Math.random();if(roll<0.50){taker.hp=Math.min(taker.maxHp,taker.hp+30);spawnDmg(taker.x,taker.y,"🎁 +30 HP!");showNotif("Present: +30 Health!","🎁","normal");}else if(roll<0.85){let c=rollPresentCard();c.do(taker);addCard(c,takerId);checkAbilityUI();spawnDmg(taker.x,taker.y,`🎁 ${c.name}!`);showNotif(`Present Gift: ${c.name}!`,c.icon,"normal");}else{taker.hp=Math.min(taker.maxHp,taker.hp+20);let c=rollPresentCard();c.do(taker);addCard(c,takerId);checkAbilityUI();spawnDmg(taker.x,taker.y,`🎁 +20 HP & ${c.name}!`);showNotif(`Present Gift: +20 HP & ${c.name}!`,c.icon,"normal");}presents.splice(i,1);updateUI();}}
}

for(let i=medkits.length-1;i>=0;i--){let taken=false;if(!player.dead&&Math.hypot(player.x-medkits[i].x,player.y-medkits[i].y)<player.radius+16){player.hp=Math.min(player.maxHp,player.hp+25);spawnJuice(medkits[i].x,medkits[i].y,'#40c057',10);spawnDmg(player.x,player.y,"+25");taken=true;}else if(coopMode&&player2.active&&!player2.dead&&Math.hypot(player2.x-medkits[i].x,player2.y-medkits[i].y)<player2.radius+16){player2.hp=Math.min(player2.maxHp,player2.hp+25);spawnJuice(medkits[i].x,medkits[i].y,'#40c057',10);spawnDmg(player2.x,player2.y,"+25");taken=true;}if(taken){playSFX('medkit');medkits.splice(i,1);updateUI();}}
for(let i=orbs.length-1;i>=0;i--){let o=orbs[i];o.x+=o.vx;o.y+=o.vy;o.vx*=0.9;o.vy*=0.9;o.life--;let d1=player.dead?Infinity:Math.hypot(player.x-o.x,player.y-o.y),d2=(coopMode&&player2.active&&!player2.dead)?Math.hypot(player2.x-o.x,player2.y-o.y):Infinity,th=(d1<d2)?player:player2,md=Math.min(d1,d2);if(md<180){o.x+=(th.x-o.x)*0.08;o.y+=(th.y-o.y)*0.08;}if(md<th.radius){th.hp=Math.min(th.maxHp,th.hp+0.5);playSFX('orb');orbs.splice(i,1);updateUI();continue;}if(o.life<=0)orbs.splice(i,1);}

for(let i=shotCards.length-1;i>=0;i--){
let sc=shotCards[i];sc.x+=sc.vx;sc.y+=sc.vy;sc.spin+=0.35;sc.life--;
for(let j=0;j<enemies.length;j++){let z=enemies[j];if(!z.dead&&!sc.hitIds.includes(z)&&Math.hypot(z.x-sc.x,z.y-sc.y)<(z.r||14)+16){sc.hitIds.push(z);z.hp-=sc.dmg;z.hit=10;spawnJuice(z.x,z.y,sc.red?'#e03131':'#ffffff',3);spawnDmg(z.x,z.y,sc.dmg);playSFX('hit');let k=Math.atan2(sc.vy,sc.vx);z.x+=Math.cos(k)*14;z.y+=Math.sin(k)*14;if(z.hp<=0)killZombie(z,sc.owner,5);sc.pierce--;if(sc.pierce<=0)break;}}
if(sc.life<=0||sc.pierce<=0)shotCards.splice(i,1);
}

for(let i=starBolts.length-1;i>=0;i--){
let sb=starBolts[i];if((!sb.target||sb.target.dead)&&enemies.length>0){let best=null,bestD=Infinity;enemies.forEach(z=>{if(!z.dead){let d=Math.hypot(z.x-sb.x,z.y-sb.y);if(d<bestD){bestD=d;best=z;}}});sb.target=best;}
if(sb.target&&!sb.target.dead){let aim=Math.atan2(sb.target.y-sb.y,sb.target.x-sb.x);sb.vx=sb.vx*0.86+Math.cos(aim)*11*0.14;sb.vy=sb.vy*0.86+Math.sin(aim)*11*0.14;}
sb.x+=sb.vx;sb.y+=sb.vy;sb.life--;if(frameCount%2===0)particles.push({x:sb.x,y:sb.y,vx:(Math.random()-0.5),vy:(Math.random()-0.5),r:2.2,a:0.8,decay:0.1,c:'#74c0fc'});
let ht=sb.life<=0;if(!ht)for(let j=0;j<enemies.length;j++)if(!enemies[j].dead&&Math.hypot(enemies[j].x-sb.x,enemies[j].y-sb.y)<(enemies[j].r||14)+12){ht=true;break;}
if(ht){spawnJuice(sb.x,sb.y,'#74c0fc',6);spawnJuice(sb.x,sb.y,'#b197fc',5);enemies.forEach(z=>{if(!z.dead&&Math.hypot(z.x-sb.x,z.y-sb.y)<65){z.hp-=sb.dmg;z.hit=10;spawnDmg(z.x,z.y,sb.dmg);if(z.hp<=0)killZombie(z,sb.owner,5);}});starBolts.splice(i,1);}
}

for(let i=missiles.length-1;i>=0;i--){
let m=missiles[i];if((!m.target||m.target.dead)&&enemies.length>0){let best=null,bestD=Infinity;enemies.forEach(z=>{if(!z.dead){let d=Math.hypot(z.x-m.x,z.y-m.y);if(d<bestD){bestD=d;best=z;}}});m.target=best;}
if(m.target&&!m.target.dead){let desired=Math.atan2(m.target.y-m.y,m.target.x-m.x);m.ang+=Math.atan2(Math.sin(desired-m.ang),Math.cos(desired-m.ang))*0.18;m.vx=Math.cos(m.ang)*10;m.vy=Math.sin(m.ang)*10;}
m.x+=m.vx;m.y+=m.vy;m.life--;if(frameCount%2===0)particles.push({x:m.x,y:m.y,vx:(Math.random()-0.5)*1.5,vy:(Math.random()-0.5)*1.5,r:2.5,a:0.7,decay:0.08,c:'#fff'});
let det=m.life<=0;if(!det)for(let j=0;j<enemies.length;j++)if(!enemies[j].dead&&Math.hypot(enemies[j].x-m.x,enemies[j].y-m.y)<(enemies[j].r||14)+14){det=true;break;}
if(det){spawnJuice(m.x,m.y,'#d62828',6);spawnJuice(m.x,m.y,'#2b8a3e',5);spawnJuice(m.x,m.y,'#ffb703',5);shockwaves.push({x:m.x,y:m.y,r:10,maxR:110,color:'#ffb703',alpha:0.85});playSFX('hit');enemies.forEach(z=>{if(!z.dead&&Math.hypot(z.x-m.x,z.y-m.y)<105){z.hp-=m.dmg;z.hit=10;spawnDmg(z.x,z.y,m.dmg);let k=Math.atan2(z.y-m.y,z.x-m.x);z.x+=Math.cos(k)*20;z.y+=Math.sin(k)*20;if(z.hp<=0)killZombie(z,m.owner,5);}});missiles.splice(i,1);}
}

enemies.forEach(z=>{
if(Number.isNaN(z.x)||Number.isNaN(z.y)){z.x=Math.random()*ARENA_W;z.y=Math.random()*ARENA_H;}
if(z.facing===undefined||Number.isNaN(z.facing))z.facing=Math.random()*Math.PI*2;
if(z.hit>0)z.hit--;if(z.atk>0)z.atk--;
if(z.sleep&&z.sleep>0){if(frameCount%25===0)particles.push({x:z.x+6,y:z.y-(z.r||14)-6,vx:0.25,vy:-0.6,r:2.5,a:0.85,decay:0.04,c:'#8fd3ff'});return;}
if(z.freeze&&z.freeze>0){z.freeze--;if(z.freeze%15===0)spawnJuice(z.x,z.y,'#e9ecef',1);}
else{
if(z.burn>0){z.burn--;if(z.burn%20===0){z.hp-=(z.burnDmg||2);spawnJuice(z.x,z.y,'#ff922b',1);}if(z.hp<=0&&!z.dead){killZombie(z,null);return;}}
let cs=z.spd;if(z.slow>0){z.slow--;cs=z.spd*(z.slowFactor||0.5);if(z.slow%10===0)spawnJuice(z.x,z.y,'#a5d8ff',1);}
let d1=(player.dead||player.shadowMode>0)?Infinity:Math.hypot(player.x-z.x,player.y-z.y),d2=(!coopMode||!player2.active||player2.dead||player2.shadowMode>0)?Infinity:Math.hypot(player2.x-z.x,player2.y-z.y);
if(villageMode){
let vd=Math.hypot(villageCenter.x-z.x,villageCenter.y-z.y);
if(vd<120){z.x=villageCenter.x+(z.x-villageCenter.x)*(120/(vd||1));z.y=villageCenter.y+(z.y-villageCenter.y)*(120/(vd||1));z.villageAtk=(z.villageAtk||0)+1;if(z.villageAtk>=48){z.villageAtk=0;villageHealth=Math.max(0,villageHealth-Math.ceil(14+wave*0.55));updateVillageHUD();playTone(95,'square',0.12,0.12,true);if(villageHealth<=0&&appState==='PLAY')triggerDeath();}}
else{z.facing=Math.atan2(villageCenter.y-z.y,villageCenter.x-z.x);z.x+=Math.cos(z.facing)*cs;z.y+=Math.sin(z.facing)*cs;z.villageAtk=0;}
}
else if(d1===Infinity&&d2===Infinity){
if(Math.random()<0.02)z.facing+=(Math.random()-0.5)*1.2;z.x+=Math.cos(z.facing)*cs*0.5;z.y+=Math.sin(z.facing)*cs*0.5;
let zr=z.r||14;if(z.x<zr||z.x>ARENA_W-zr){z.x=Math.max(zr,Math.min(ARENA_W-zr,z.x));z.facing=Math.PI-z.facing;}if(z.y<zr||z.y>ARENA_H-zr){z.y=Math.max(zr,Math.min(ARENA_H-zr,z.y));z.facing=-z.facing;}
}
else{let dt=(d1<d2)?player:player2;z.facing=Math.atan2(dt.y-z.y,dt.x-z.x);z.x+=Math.cos(z.facing)*cs;z.y+=Math.sin(z.facing)*cs;}
mapObjects.forEach(o=>{if(o.type!=='bush')resolveStaticCollision(z,o);});
}
[player,player2].forEach(p=>{if(p.active&&!p.dead&&p.barrier&&p.barrierRadius>p.radius+30){let dist=Math.hypot(z.x-p.x,z.y-p.y),bRad=p.barrierRadius+(z.r||14);if(dist<bRad&&dist>0){let k=Math.atan2(z.y-p.y,z.x-p.x),push=(bRad-dist)+8;z.x+=Math.cos(k)*push;z.y+=Math.sin(k)*push;}}});
});

for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++)collide(enemies[i],enemies[j]);

let zDmg=0.35+((wave-1)*0.035);
enemies.forEach(z=>{
if(z.sleep&&z.sleep>0)return;
let zh=zDmg*(z.dmgMult||1);
if(!player.dead&&Math.hypot(player.x-z.x,player.y-z.y)<player.radius+(z.r||14)&&!admin.god&&z.atk<=0&&!z.dead){player.hp-=Math.max(0.1,zh-player.armor);z.atk=30;screenShake=0.8;player.hitFlash=5;updateUI();if(player.hp<=0){player.dead=true;playSFX('crack');spawnJuice(player.x,player.y,'#339af0',20);updateUI();if(!coopMode||(coopMode&&(!player2.active||player2.dead)))triggerDeath();}}
if(coopMode&&player2.active&&!player2.dead&&Math.hypot(player2.x-z.x,player2.y-z.y)<player2.radius+(z.r||14)&&!admin.god&&z.atk<=0&&!z.dead){player2.hp-=Math.max(0.1,zh-player2.armor);z.atk=30;screenShake=0.8;player2.hitFlash=5;updateUI();if(player2.hp<=0){player2.dead=true;playSFX('crack');spawnJuice(player2.x,player2.y,'#e03131',20);updateUI();if(player.dead)triggerDeath();}}
});

[player,player2].forEach(p=>{
if(p.active&&!p.dead){
for(let i=0;i<p.count;i++){
let ang=p.rot+(i*Math.PI*2/p.count),off=p.radius+p.orbit,sx=p.x+Math.cos(ang)*off,sy=p.y+Math.sin(ang)*off,ex=p.x+Math.cos(ang)*(off+p.len),ey=p.y+Math.sin(ang)*(off+p.len);
enemies.forEach(z=>{
if(z.hit>0||z.dead)return;
if(distSeg(z.x,z.y,sx,sy,ex,ey)<(z.r||14)+p.wid/2){
let d=admin.overclock?9999:p.damage;
z.hp-=d;z.hit=10;if(p.candyCaneEnchant&&Math.random()<0.18){z.freeze=Math.max(z.freeze||0,60);spawnJuice(z.x,z.y,'#a5d8ff',4);}if(p.fire){z.burn=120;z.burnDmg=2*(p.fireLvl||1);}if(p.ice){z.slow=120;z.slowFactor=Math.max(0.15,0.5-((p.iceLvl||1)-1)*0.1);}
if(p.adminOutput){z.freeze=180;z.lightningAura=true;spawnLightning(p.x,p.y,z.x,z.y);}
spawnJuice(z.x,z.y,'#fff',2);spawnDmg(z.x,z.y,d);
if(p.jingleBells)playTone(1250+Math.random()*350,'sine',0.12,0.08);else playSFX('hit');
spawnSlash(z.x,z.y,ang+Math.PI/2);
let k=Math.atan2(z.y-p.y,z.x-p.x);z.x+=Math.cos(k)*p.knockback;z.y+=Math.sin(k)*p.knockback;
if(p.phantomChain){let chains=2+(p.phantomLvl||1),cDmg=Math.max(55,Math.floor(d*0.6)),chained=0;for(let ci=0;ci<enemies.length&&chained<chains;ci++){let nz=enemies[ci];if(nz!==z&&!nz.dead&&Math.hypot(nz.x-z.x,nz.y-z.y)<170){nz.hp-=cDmg;nz.hit=8;spawnLightning(z.x,z.y,nz.x,nz.y);spawnDmg(nz.x,nz.y,cDmg);if(nz.hp<=0)killZombie(nz,p,5);chained++;}}}
if(z.hp<=0)killZombie(z,p);
}
});
}
}
});

let c=enemies.length;enemies=enemies.filter(z=>!z.dead);
if(luckKills>=1000&&appState==='PLAY'){updateUI();triggerLuckBurst();}
else if(enemies.length!==c||(enemies.length===0&&zombiesToSpawn===0&&!isSpawning&&appState==='PLAY')){updateUI();checkWave();}
}

player.x=Math.max(player.radius,Math.min(ARENA_W-player.radius,player.x));player.y=Math.max(player.radius,Math.min(ARENA_H-player.radius,player.y));
if(coopMode){player2.x=Math.max(player2.radius,Math.min(ARENA_W-player2.radius,player2.x));player2.y=Math.max(player2.radius,Math.min(ARENA_H-player2.radius,player2.y));}
if(appState!=='MENU'&&appState!=='DEAD'&&appState!=='DYING'&&appState!=='WIN'){
if(coopMode&&player2.active){
let distX=Math.abs(player.x-player2.x),distY=Math.abs(player.y-player2.y);
if(appState==='DRAFT')isDynamicSplit=true;
else if(!isDynamicSplit&&(distX>canvas.width*0.7||distY>canvas.height*0.7)){isDynamicSplit=true;cam2.x=cam.x;cam2.y=cam.y;}
else if(isDynamicSplit&&distX<canvas.width*0.5&&distY<canvas.height*0.5)isDynamicSplit=false;
if(isDynamicSplit){targetCam.x=Math.max(0,Math.min(ARENA_W-canvas.width/2,player.x-canvas.width/4));targetCam.y=Math.max(0,Math.min(ARENA_H-canvas.height,player.y-canvas.height/2));targetCam2.x=Math.max(0,Math.min(ARENA_W-canvas.width/2,player2.x-canvas.width/4));targetCam2.y=Math.max(0,Math.min(ARENA_H-canvas.height,player2.y-canvas.height/2));cam.x+=(targetCam.x-cam.x)*0.1;cam.y+=(targetCam.y-cam.y)*0.1;cam2.x+=(targetCam2.x-cam2.x)*0.1;cam2.y+=(targetCam2.y-cam2.y)*0.1;}
else{let midX=(player.x+player2.x)/2,midY=(player.y+player2.y)/2;targetCam.x=Math.max(0,Math.min(ARENA_W-canvas.width,midX-canvas.width/2));targetCam.y=Math.max(0,Math.min(ARENA_H-canvas.height,midY-canvas.height/2));cam.x+=(targetCam.x-cam.x)*0.1;cam.y+=(targetCam.y-cam.y)*0.1;cam2.x=cam.x;cam2.y=cam.y;}
}else if(coopMode&&!player2.active){isDynamicSplit=true;targetCam.x=Math.max(0,Math.min(ARENA_W-canvas.width/2,player.x-canvas.width/4));targetCam.y=Math.max(0,Math.min(ARENA_H-canvas.height,player.y-canvas.height/2));cam.x+=(targetCam.x-cam.x)*0.1;cam.y+=(targetCam.y-cam.y)*0.1;}
else{targetCam.x=Math.max(0,Math.min(ARENA_W-canvas.width,player.x-canvas.width/2));targetCam.y=Math.max(0,Math.min(ARENA_H-canvas.height,player.y-canvas.height/2));cam.x+=(targetCam.x-cam.x)*0.1;cam.y+=(targetCam.y-cam.y)*0.1;}
}
for(let i=particles.length-1;i>=0;i--){particles[i].x+=particles[i].vx;particles[i].y+=particles[i].vy;particles[i].a-=particles[i].decay;if(particles[i].a<=0)particles.splice(i,1);}
for(let i=damageTexts.length-1;i>=0;i--){damageTexts[i].y-=1.2;damageTexts[i].a-=0.03;damageTexts[i].scale=Math.max(1,damageTexts[i].scale-0.1);if(damageTexts[i].a<=0)damageTexts.splice(i,1);}
for(let i=slashes.length-1;i>=0;i--){slashes[i].life-=0.15;if(slashes[i].life<=0)slashes.splice(i,1);}
for(let i=playerTrail.length-1;i>=0;i--){playerTrail[i].a-=0.05;if(playerTrail[i].a<=0)playerTrail.splice(i,1);}
for(let i=lightnings.length-1;i>=0;i--){lightnings[i].life--;if(lightnings[i].life<=0)lightnings.splice(i,1);}
}

function drawWaypoint(ctx,fx,fy,tx,ty,color,icon){
let dx=tx-fx,dy=ty-fy,dist=Math.hypot(dx,dy),sr=Math.min(canvas.width,canvas.height)/2-40;
if(dist>sr+40){let ang=Math.atan2(dy,dx),px=fx+Math.cos(ang)*sr,py=fy+Math.sin(ang)*sr;ctx.save();ctx.translate(px,py);ctx.rotate(ang);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(-10,12);ctx.lineTo(-10,-12);ctx.fill();ctx.restore();ctx.save();ctx.translate(px-Math.cos(ang)*28,py-Math.sin(ang)*28);ctx.font='900 16px Nunito';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='rgba(0,0,0,0.5)';ctx.shadowBlur=4;ctx.fillText(icon,0,0);ctx.restore();}
}

function drawSantaHat(ctx,x,y,r){
ctx.save();ctx.translate(x,y-r*0.88);let bw=r*1.48,bh=Math.max(6,r*0.34);
ctx.fillStyle='rgba(0,0,0,0.14)';ctx.beginPath();ctx.ellipse(0,bh*0.25,bw*0.48,bh*0.45,0,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#d62828';ctx.strokeStyle='#9e1919';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-bw*0.42,0);ctx.quadraticCurveTo(-r*0.1,-r*1.12,r*0.78,-r*0.42);ctx.quadraticCurveTo(r*0.45,-r*0.16,bw*0.42,0);ctx.closePath();ctx.fill();ctx.stroke();
ctx.strokeStyle='rgba(255,255,255,0.28)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-bw*0.24,-bh*0.35);ctx.quadraticCurveTo(0,-r*0.72,r*0.45,-r*0.4);ctx.stroke();
ctx.fillStyle='#ffffff';ctx.strokeStyle='#dee2e6';ctx.lineWidth=1.2;ctx.beginPath();ctx.roundRect(-bw*0.5,-bh*0.5,bw,bh,bh*0.5);ctx.fill();ctx.stroke();
let pomR=Math.max(4.5,r*0.24);ctx.fillStyle='#ffffff';ctx.strokeStyle='#dee2e6';ctx.beginPath();ctx.arc(r*0.82,-r*0.36,pomR,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
}

function drawVillagePlaza(ctx,t,lightPalette){
let vx=villageCenter.x,vy=villageCenter.y;ctx.save();
let pg=ctx.createRadialGradient(vx,vy,30,vx,vy,410);pg.addColorStop(0,'rgba(255,224,138,0.35)');pg.addColorStop(0.55,'rgba(186,206,224,0.45)');pg.addColorStop(1,'rgba(229,241,252,0)');
ctx.fillStyle=pg;ctx.beginPath();ctx.arc(vx,vy,410,0,Math.PI*2);ctx.fill();
ctx.strokeStyle='#cbd5e1';ctx.lineWidth=28;for(let i=0;i<6;i++){let a=i*Math.PI/3;ctx.beginPath();ctx.moveTo(vx,vy);ctx.lineTo(vx+Math.cos(a)*340,vy+Math.sin(a)*340);ctx.stroke();}
ctx.fillStyle='#dbe4ee';ctx.beginPath();ctx.arc(vx,vy,152,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#b4c5d6';ctx.lineWidth=4;ctx.stroke();
ctx.fillStyle='#e7eef5';ctx.beginPath();ctx.arc(vx,vy,128,0,Math.PI*2);ctx.fill();
for(let ring=0;ring<16;ring++){let a=(ring/16)*Math.PI*2;ctx.fillStyle=ring%2===0?'#d62828':'#2b8a3e';ctx.beginPath();ctx.arc(vx+Math.cos(a)*140,vy+Math.sin(a)*140,4,0,Math.PI*2);ctx.fill();}
ctx.fillStyle='rgba(0,0,0,0.16)';ctx.beginPath();ctx.ellipse(vx,vy+74,102,24,0,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#8b2635';ctx.fillRect(vx+38,vy-115,22,46);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(vx+35,vy-118,28,8,4);ctx.fill();
ctx.fillStyle='#fff3e0';ctx.strokeStyle='#7f4f24';ctx.lineWidth=4;ctx.beginPath();ctx.roundRect(vx-82,vy-56,164,122,10);ctx.fill();ctx.stroke();
ctx.fillStyle='#7f4f24';ctx.fillRect(vx-82,vy-14,164,7);ctx.fillRect(vx-54,vy-56,6,122);ctx.fillRect(vx+48,vy-56,6,122);
ctx.fillStyle='#b4232b';ctx.strokeStyle='#7f1d1d';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(vx-100,vy-52);ctx.lineTo(vx,vy-134);ctx.lineTo(vx+100,vy-52);ctx.closePath();ctx.fill();ctx.stroke();
ctx.fillStyle='#ffffff';for(let sx=-92;sx<=92;sx+=18){ctx.beginPath();ctx.arc(vx+sx,vy-52+Math.abs(sx)*0.04,11,0,Math.PI*2);ctx.fill();}
for(let li=0;li<11;li++){let lx=vx-88+li*17.6,ly=vy-47+Math.sin(li*0.8)*3,col=lightPalette[(li+Math.floor(t*2.2))%lightPalette.length];ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=10;ctx.beginPath();ctx.arc(lx,ly,3.8,0,Math.PI*2);ctx.fill();}
ctx.shadowBlur=0;ctx.fillStyle='#ffd43b';ctx.shadowColor='#ffb703';ctx.shadowBlur=18;ctx.beginPath();ctx.roundRect(vx-66,vy-32,30,30,4);ctx.fill();ctx.beginPath();ctx.roundRect(vx+36,vy-32,30,30,4);ctx.fill();
ctx.shadowBlur=0;ctx.strokeStyle='#6b3f2a';ctx.lineWidth=2.5;ctx.strokeRect(vx-66,vy-32,30,30);ctx.strokeRect(vx+36,vy-32,30,30);
ctx.beginPath();ctx.moveTo(vx-51,vy-32);ctx.lineTo(vx-51,vy-2);ctx.moveTo(vx-66,vy-17);ctx.lineTo(vx-36,vy-17);ctx.moveTo(vx+51,vy-32);ctx.lineTo(vx+51,vy-2);ctx.moveTo(vx+36,vy-17);ctx.lineTo(vx+66,vy-17);ctx.stroke();
ctx.fillStyle='#6b3f2a';ctx.beginPath();ctx.roundRect(vx-20,vy+10,40,56,[18,18,0,0]);ctx.fill();ctx.fillStyle='#ffd43b';ctx.beginPath();ctx.arc(vx+11,vy+38,3.5,0,Math.PI*2);ctx.fill();
ctx.strokeStyle='#2b8a3e';ctx.lineWidth=7;ctx.beginPath();ctx.arc(vx,vy-64,15,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#ff2a55';ctx.beginPath();ctx.arc(vx,vy-49,4,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#ffd43b';ctx.shadowColor='#ffd43b';ctx.shadowBlur=14;ctx.beginPath();ctx.arc(vx,vy-142,7,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
let hpPct=Math.max(0,villageHealth/villageMaxHealth);
ctx.fillStyle='rgba(15,23,42,0.78)';ctx.beginPath();ctx.roundRect(vx-82,vy+80,164,16,99);ctx.fill();ctx.strokeStyle='#ffd43b';ctx.lineWidth=2;ctx.stroke();
ctx.fillStyle=hpPct<0.3?'#ff4d4d':(hpPct<0.6?'#fcc419':'#51cf66');if(hpPct>0){ctx.beginPath();ctx.roundRect(vx-79,vy+83,Math.max(8,158*hpPct),10,99);ctx.fill();}
ctx.fillStyle='#ffffff';ctx.strokeStyle='rgba(0,0,0,0.65)';ctx.lineWidth=4;ctx.font='900 14px Nunito';ctx.textAlign='center';ctx.strokeText('🎄 CHRISTMAS VILLAGE 🎄',vx,vy+114);ctx.fillText('🎄 CHRISTMAS VILLAGE 🎄',vx,vy+114);
ctx.restore();
}

function drawSwordBlade(ctx,p,mat,sOffset,t,lightPalette){
if(p.hasMochadaShin){ctx.fillStyle='#111';ctx.strokeStyle='#e03131';ctx.lineWidth=2.2;ctx.shadowColor='#e03131';ctx.shadowBlur=14;ctx.beginPath();ctx.moveTo(sOffset,-p.wid*0.38);ctx.lineTo(sOffset+p.len+16,-p.wid*0.25);ctx.lineTo(sOffset+p.len+24,0);ctx.lineTo(sOffset+p.len+10,p.wid*0.32);ctx.lineTo(sOffset,p.wid*0.32);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#ff8787';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(sOffset+10,0);ctx.lineTo(sOffset+p.len+12,0);ctx.stroke();ctx.fillStyle='#e03131';ctx.fillRect(sOffset,-p.wid*1.15,5,p.wid*2.3);ctx.shadowBlur=0;return;}
if(p.adminOutput){ctx.fillStyle='#110000';ctx.strokeStyle='#ff2a55';ctx.lineWidth=2.5;ctx.shadowColor='#ff0000';ctx.shadowBlur=18;ctx.beginPath();ctx.moveTo(sOffset,-p.wid*0.55);ctx.lineTo(sOffset+p.len-8,-p.wid*0.45);ctx.lineTo(sOffset+p.len+6,0);ctx.lineTo(sOffset+p.len-8,p.wid*0.45);ctx.lineTo(sOffset,p.wid*0.55);ctx.closePath();ctx.fill();ctx.stroke();ctx.strokeStyle='#ffff00';ctx.shadowColor='#ffff00';ctx.shadowBlur=8;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sOffset+4,0);for(let step=1;step<=6;step++)ctx.lineTo(sOffset+(p.len/6)*step,(Math.random()-0.5)*(p.wid*1.5));ctx.stroke();ctx.shadowBlur=0;return;}
ctx.save();let bc=p.candyCaneEnchant?'#d62828':mat.color,oc=p.candyCaneEnchant?'#ffffff':mat.outline;
if(p.swordTier>=3){ctx.shadowColor=mat.outline;ctx.shadowBlur=p.swordTier>=5?16:10;}
ctx.fillStyle=bc;ctx.strokeStyle=oc;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sOffset,-p.wid/2);ctx.lineTo(sOffset+p.len-7,-p.wid*0.45);ctx.lineTo(sOffset+p.len+4,0);ctx.lineTo(sOffset+p.len-7,p.wid*0.45);ctx.lineTo(sOffset,p.wid/2);ctx.closePath();ctx.fill();ctx.stroke();
if(p.candyCaneEnchant){ctx.save();ctx.clip();ctx.strokeStyle='#ffffff';ctx.lineWidth=Math.max(3,p.wid*0.36);for(let s=-p.len;s<p.len*2;s+=11){ctx.beginPath();ctx.moveTo(sOffset+s,-p.wid);ctx.lineTo(sOffset+s+11,p.wid);ctx.stroke();}ctx.restore();}
let gp=((t*1.8)%1.4)*p.len;if(gp>4&&gp<p.len-4){ctx.fillStyle='rgba(255,255,255,0.55)';ctx.beginPath();ctx.arc(sOffset+gp,0,Math.max(2,p.wid*0.25),0,Math.PI*2);ctx.fill();}
if(p.swordTier===3){ctx.fillStyle='#eebefa';for(let si=0;si<3;si++){let sx=sOffset+8+((si*13+t*18)%Math.max(12,p.len-10));ctx.fillRect(sx,Math.sin(t*4+si)*(p.wid*0.25),2.5,2.5);}}
else if(p.swordTier===4){ctx.fillStyle='#fff9db';ctx.shadowColor='#fcc419';ctx.shadowBlur=10;ctx.beginPath();ctx.moveTo(sOffset+2,-p.wid*0.6);ctx.quadraticCurveTo(sOffset+p.len*0.4,-p.wid*1.2,sOffset+p.len*0.7,-p.wid*0.3);ctx.fill();}
else if(p.swordTier===5){ctx.fillStyle='#ff2a55';ctx.shadowColor='#ff2a55';ctx.shadowBlur=12;ctx.fillRect(sOffset+p.len*0.15,-1.5,p.len*0.7,3);}
else if(p.swordTier===6){ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(sOffset+6,-p.wid/2-1.5,p.len-10,p.wid*0.42,4);ctx.fill();for(let li=0;li<4;li++){let lx=sOffset+10+(p.len-18)*(li/3),lc=lightPalette[(li+Math.floor(t*1.8))%lightPalette.length];ctx.fillStyle=lc;ctx.shadowColor=lc;ctx.shadowBlur=9;ctx.beginPath();ctx.arc(lx,0,2.9,0,Math.PI*2);ctx.fill();}}
ctx.shadowBlur=0;ctx.fillStyle=p.swordTier>=1||p.adminOutput?'#343a40':'#f5deb3';ctx.fillRect(sOffset+2,-p.wid*0.85,5,p.wid*1.7);ctx.restore();
}

function drawNutcrackerSprite(x,y,anim=0,angle=0,scale=1){
ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.rotate(angle);
const bob=Math.sin(anim*2.5)*2.2,legSwing=Math.sin(anim*3.5)*3.5,armSwing=Math.cos(anim*3.5)*2.5;
ctx.translate(0,-bob);
// Ground shadow
ctx.fillStyle='rgba(0,0,0,0.22)';ctx.beginPath();ctx.ellipse(0,13,10,3.5,0,0,Math.PI*2);ctx.fill();
// Legs and boots
ctx.strokeStyle='#171717';ctx.lineWidth=4.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-3,5);ctx.lineTo(-4+legSwing,13);ctx.moveTo(3,5);ctx.lineTo(4-legSwing,13);ctx.stroke();
ctx.fillStyle='#171717';ctx.fillRect(-9+legSwing,11,7,4);ctx.fillRect(2-legSwing,11,7,4);
// Red uniform and gold trim
ctx.fillStyle='#b4232b';ctx.strokeStyle='#64131b';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(-7,-7,14,15,3);ctx.fill();ctx.stroke();
ctx.fillStyle='#ffd43b';ctx.fillRect(-6,-1,12,2);ctx.fillRect(-1.5,-6,3,13);
for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(0,-4+k*4,0.9,0,Math.PI*2);ctx.fill();}
// Arms and hands
ctx.strokeStyle='#b4232b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-6,-4);ctx.lineTo(-10,-2+armSwing);ctx.moveTo(6,-4);ctx.lineTo(10,-2-armSwing);ctx.stroke();
ctx.fillStyle='#f3d4ad';ctx.beginPath();ctx.arc(-10,-2+armSwing,2.3,0,Math.PI*2);ctx.arc(10,-2-armSwing,2.3,0,Math.PI*2);ctx.fill();
// Face, eyes, and moustache
ctx.fillStyle='#f3d4ad';ctx.beginPath();ctx.arc(0,-13,6.2,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#171717';ctx.beginPath();ctx.arc(-2,-14,0.9,0,Math.PI*2);ctx.arc(2,-14,0.9,0,Math.PI*2);ctx.fill();
ctx.strokeStyle='#3b2115';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(-3,-10);ctx.lineTo(0,-9);ctx.lineTo(3,-10);ctx.stroke();
// Green shako hat and gold badge
ctx.fillStyle='#176b3a';ctx.strokeStyle='#0b3d20';ctx.lineWidth=1;ctx.fillRect(-7,-23,14,7);ctx.strokeRect(-7,-23,14,7);
ctx.fillStyle='#ffd43b';ctx.fillRect(-8,-17,16,2);ctx.fillRect(-2,-22,4,3);
// Sword
ctx.save();ctx.translate(10,-2);ctx.rotate(-0.35+Math.sin(anim*4)*0.12);ctx.fillStyle='#795548';ctx.fillRect(-1,-2,3,6);ctx.fillStyle='#ffd43b';ctx.fillRect(-3,-3,7,2);ctx.fillStyle='#e9ecef';ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(2,-16);ctx.lineTo(4,-3);ctx.closePath();ctx.fill();ctx.restore();
ctx.restore();
}

function drawWorldScene(cameraX,cameraY,ownerId){
ctx.save();let sx=(Math.random()-0.5)*screenShake,sy=(Math.random()-0.5)*screenShake;ctx.translate(-cameraX+sx,-cameraY+sy);
let globalDark=(player.shadowMode>0)||(coopMode&&player2.active&&player2.shadowMode>0);
if(!globalDark){
ctx.lineWidth=2;ctx.strokeStyle=adminWeather?"rgba(100, 0, 0, 0.3)":"rgba(214, 40, 40, 0.06)";ctx.beginPath();
let startX=Math.floor(cameraX/100)*100,startY=Math.floor(cameraY/100)*100;
for(let x=startX;x<cameraX+canvas.width+100;x+=100){ctx.moveTo(x,cameraY);ctx.lineTo(x,cameraY+canvas.height);}
for(let y=startY;y<cameraY+canvas.height+100;y+=100){ctx.moveTo(cameraX,y);ctx.lineTo(cameraX+canvas.width,y);}
ctx.stroke();ctx.fillStyle=adminWeather?"rgba(150, 0, 0, 0.3)":"rgba(255, 255, 255, 0.85)";ctx.beginPath();
grassTufts.forEach(g=>{if(g.x>cameraX-30&&g.x<cameraX+canvas.width+30&&g.y>cameraY-30&&g.y<cameraY+canvas.height+30){if(g.type===1){ctx.moveTo(g.x+5,g.y);ctx.ellipse(g.x,g.y,6,3,0,0,Math.PI*2);}else{ctx.moveTo(g.x+3,g.y);ctx.arc(g.x,g.y,2.5,0,Math.PI*2);}}});ctx.fill();
}
let t=performance.now()*0.005;const lightPalette=['#ff2a55','#ffd43b','#339af0','#51cf66'];
if(villageMode&&!globalDark)drawVillagePlaza(ctx,t,lightPalette);

mapObjects.forEach(o=>{
if(o.x<cameraX-o.s-70||o.x>cameraX+canvas.width+o.s+70||o.y<cameraY-o.s-70||o.y>cameraY+canvas.height+o.s+70)return;
if(o.type==='pond'){ctx.fillStyle=adminWeather?'#5c0000':'#a5d8ff';ctx.beginPath();ctx.ellipse(o.x,o.y,o.s,o.s*0.7,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=adminWeather?'#8a0303':'#d0ebff';ctx.beginPath();ctx.ellipse(o.x-o.s*0.2,o.y+o.s*0.15,o.s*0.5,o.s*0.3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(255,255,255,0.65)';ctx.beginPath();ctx.ellipse(o.x+o.s*0.35,o.y-o.s*0.2,o.s*0.25,o.s*0.09,-0.4,0,Math.PI*2);ctx.fill();}
else if(o.type==='stone'){ctx.fillStyle=(globalDark||adminWeather)?'#343a40':'#adb5bd';ctx.beginPath();ctx.ellipse(o.x,o.y,o.s*0.5,o.s*0.4,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=(globalDark||adminWeather)?'#495057':'#ffffff';ctx.beginPath();ctx.ellipse(o.x,o.y-o.s*0.12,o.s*0.42,o.s*0.24,0,0,Math.PI*2);ctx.fill();}
else if(o.type==='house'){
let pal=o.pal||{wall:'#f6e7cb',roof:'#b4232b',trim:'#7f4f24'};ctx.save();ctx.translate(o.x,o.y);
ctx.fillStyle='rgba(0,0,0,0.14)';ctx.beginPath();ctx.ellipse(0,o.s*0.42,o.s*0.58,o.s*0.16,0,0,Math.PI*2);ctx.fill();
ctx.fillStyle='#8b2635';ctx.fillRect(o.s*0.18,-o.s*0.78,12,26);ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(o.s*0.15,-o.s*0.81,18,5,3);ctx.fill();
ctx.fillStyle=pal.wall;ctx.strokeStyle=pal.trim;ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect(-o.s*0.48,-o.s*0.34,o.s*0.96,o.s*0.72,6);ctx.fill();ctx.stroke();
ctx.fillStyle=pal.trim;ctx.fillRect(-o.s*0.48,-o.s*0.08,o.s*0.96,4);
ctx.fillStyle=pal.roof;ctx.strokeStyle='#4a151b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-o.s*0.58,-o.s*0.32);ctx.lineTo(0,-o.s*0.88);ctx.lineTo(o.s*0.58,-o.s*0.32);ctx.closePath();ctx.fill();ctx.stroke();
ctx.fillStyle='#ffffff';for(let sx=-o.s*0.5;sx<=o.s*0.5;sx+=12){ctx.beginPath();ctx.arc(sx,-o.s*0.33,7,0,Math.PI*2);ctx.fill();}
for(let li=0;li<6;li++){let lx=-o.s*0.42+li*(o.s*0.168),col=lightPalette[(li+o.seed+Math.floor(t*2))%lightPalette.length];ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=7;ctx.beginPath();ctx.arc(lx,-o.s*0.3,2.8,0,Math.PI*2);ctx.fill();}
ctx.shadowBlur=0;ctx.fillStyle='#6b3f2a';ctx.beginPath();ctx.roundRect(-9,-o.s*0.05,18,o.s*0.43,[8,8,0,0]);ctx.fill();
ctx.fillStyle='#ffd43b';ctx.shadowColor='#ffb703';ctx.shadowBlur=10;ctx.beginPath();ctx.roundRect(-o.s*0.36,-o.s*0.18,16,16,3);ctx.fill();ctx.beginPath();ctx.roundRect(o.s*0.18,-o.s*0.18,16,16,3);ctx.fill();
ctx.shadowBlur=0;ctx.strokeStyle=pal.trim;ctx.lineWidth=1.5;ctx.strokeRect(-o.s*0.36,-o.s*0.18,16,16);ctx.strokeRect(o.s*0.18,-o.s*0.18,16,16);ctx.restore();
}
else if(o.type==='snowman'){ctx.save();ctx.translate(o.x,o.y);ctx.fillStyle='rgba(0,0,0,0.12)';ctx.beginPath();ctx.ellipse(0,14,15,6,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffffff';ctx.strokeStyle='#cfe2f3';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,5,12,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,-10,9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#d62828';ctx.fillRect(-8,-3,16,4);ctx.fillStyle='#f77f00';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(9,-8);ctx.lineTo(0,-7);ctx.closePath();ctx.fill();ctx.fillStyle='#212529';ctx.fillRect(-7,-23,14,6);ctx.fillRect(-10,-18,20,2.5);ctx.restore();}
else if(o.type==='lamp'){ctx.save();let glow=ctx.createRadialGradient(o.x,o.y-28,3,o.x,o.y-28,44);glow.addColorStop(0,'rgba(255,212,59,0.55)');glow.addColorStop(1,'rgba(255,212,59,0)');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(o.x,o.y-28,44,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2f3e46';ctx.fillRect(o.x-3,o.y-26,6,46);ctx.fillStyle='#d62828';ctx.fillRect(o.x-3,o.y-12,6,6);ctx.fillStyle='#ffd43b';ctx.shadowColor='#ffd43b';ctx.shadowBlur=16;ctx.beginPath();ctx.arc(o.x,o.y-29,8,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(o.x,o.y-36,7,Math.PI,0);ctx.fill();ctx.restore();}
else if(o.type==='tree'){
ctx.fillStyle='rgba(0,0,0,0.08)';ctx.beginPath();ctx.ellipse(o.x,o.y+o.s*0.8,o.s*0.6,o.s*0.3,0,0,Math.PI*2);ctx.fill();
ctx.fillStyle=globalDark?'#212529':(adminWeather?'#111':'#6f4e37');ctx.fillRect(o.x-o.s*0.1,o.y,o.s*0.2,o.s);
ctx.fillStyle=globalDark?'#000':(adminWeather?'#400':'#1b5e20');ctx.beginPath();ctx.arc(o.x,o.y-o.s*0.2,o.s*0.6,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(o.x-o.s*0.3,o.y+o.s*0.2,o.s*0.5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(o.x+o.s*0.3,o.y+o.s*0.2,o.s*0.5,0,Math.PI*2);ctx.fill();
ctx.fillStyle=globalDark?'#111':(adminWeather?'#600':'#2e7d32');ctx.beginPath();ctx.arc(o.x-o.s*0.1,o.y-o.s*0.3,o.s*0.32,0,Math.PI*2);ctx.fill();
if(!globalDark&&!adminWeather){ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(o.x,o.y-o.s*0.45,o.s*0.28,Math.PI,0);ctx.fill();ctx.beginPath();ctx.arc(o.x-o.s*0.32,o.y+o.s*0.02,o.s*0.22,Math.PI,0);ctx.fill();ctx.beginPath();ctx.arc(o.x+o.s*0.32,o.y+o.s*0.02,o.s*0.22,Math.PI,0);ctx.fill();}
let phase=Math.floor(t*1.4+o.seed);[{dx:-0.35,dy:0.25},{dx:0.05,dy:0.32},{dx:0.38,dy:0.18},{dx:-0.22,dy:-0.05},{dx:0.22,dy:-0.1},{dx:0,dy:-0.32}].forEach((b,bi)=>{let col=lightPalette[(bi+phase)%lightPalette.length];ctx.save();ctx.globalAlpha=0.65+0.35*Math.sin(t*3+bi+o.seed);ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=9;ctx.beginPath();ctx.arc(o.x+b.dx*o.s,o.y+b.dy*o.s,4,0,Math.PI*2);ctx.fill();ctx.restore();});
ctx.save();ctx.fillStyle='#ffd43b';ctx.shadowColor='#ffd43b';ctx.shadowBlur=10;ctx.beginPath();ctx.arc(o.x,o.y-o.s*0.78,5,0,Math.PI*2);ctx.fill();ctx.restore();
}
else if(o.type==='bush'){
ctx.fillStyle=globalDark?'#111':(adminWeather?'#300':'#2b6a2e');ctx.beginPath();ctx.arc(o.x,o.y,o.s*0.4,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(o.x-o.s*0.2,o.y+o.s*0.1,o.s*0.3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(o.x+o.s*0.2,o.y+o.s*0.1,o.s*0.3,0,Math.PI*2);ctx.fill();
ctx.fillStyle=globalDark?'#212529':(adminWeather?'#500':'#388e3c');ctx.beginPath();ctx.arc(o.x,o.y-o.s*0.1,o.s*0.22,0,Math.PI*2);ctx.fill();
if(!globalDark&&!adminWeather){ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(o.x,o.y-o.s*0.24,o.s*0.18,Math.PI,0);ctx.fill();}
let bPhase=Math.floor(t*1.4+o.seed);[{dx:-0.22,dy:0.1},{dx:0.22,dy:0.08},{dx:0,dy:-0.15}].forEach((b,bi)=>{let col=lightPalette[(bi+bPhase)%lightPalette.length];ctx.save();ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=6;ctx.beginPath();ctx.arc(o.x+b.dx*o.s,o.y+b.dy*o.s,3.2,0,Math.PI*2);ctx.fill();ctx.restore();});
}
});

smokePuffs.forEach(sp=>{ctx.save();ctx.globalAlpha=sp.a;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(sp.x,sp.y,sp.r,0,Math.PI*2);ctx.fill();ctx.restore();});
ctx.save();ctx.shadowColor="rgba(0,0,0,0.1)";ctx.shadowBlur=0;ctx.shadowOffsetY=6;
if(!globalDark)playerTrail.forEach(pt=>{ctx.fillStyle=pt.color;ctx.save();ctx.globalAlpha=pt.a;ctx.beginPath();ctx.arc(pt.x,pt.y,18,0,Math.PI*2);ctx.fill();ctx.restore();});
shockwaves.forEach(sw=>{ctx.save();ctx.globalAlpha=Math.max(0,sw.alpha);ctx.strokeStyle=sw.color;ctx.lineWidth=4;ctx.shadowColor=sw.color;ctx.shadowBlur=14;ctx.beginPath();ctx.arc(sw.x,sw.y,sw.r,0,Math.PI*2);ctx.stroke();ctx.restore();});

[player,player2].forEach(p=>{
if(p.active&&p.shrine&&p.shrine.active){ctx.save();ctx.translate(p.shrine.x,p.shrine.y);ctx.fillStyle='rgba(255,212,59,0.22)';ctx.beginPath();ctx.arc(0,0,34+Math.sin(t*3)*6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffd43b';ctx.lineWidth=2.5;ctx.stroke();for(let ri=0;ri<4;ri++){let ra=t*2.4+ri*Math.PI/2;ctx.fillStyle='#ffd43b';ctx.beginPath();ctx.arc(Math.cos(ra)*28,Math.sin(ra)*28,3.2,0,Math.PI*2);ctx.fill();}ctx.fillStyle='#d62828';ctx.fillRect(-13,-12,5,24);ctx.fillRect(8,-12,5,24);ctx.fillStyle='#ffd43b';ctx.fillRect(-17,-14,34,5);ctx.fillStyle='#2b8a3e';ctx.beginPath();ctx.roundRect(-20,-21,40,8,4);ctx.fill();ctx.restore();}
if(p.active&&!p.dead&&p.frostNovaRing>0){ctx.save();ctx.strokeStyle='#a5d8ff';ctx.lineWidth=5;ctx.shadowColor='#339af0';ctx.shadowBlur=16;ctx.globalAlpha=Math.max(0.15,1-p.frostNovaRing/(200+((p.frostNovaLvl||1)-1)*35));ctx.beginPath();ctx.arc(p.x,p.y,p.frostNovaRing,0,Math.PI*2);ctx.stroke();ctx.fillStyle='rgba(165,216,255,0.14)';ctx.fill();ctx.restore();}
});

medkits.forEach(m=>{ctx.fillStyle='rgba(64,192,87,0.3)';ctx.beginPath();ctx.arc(m.x,m.y,25+Math.sin(t*3)*5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.roundRect(m.x-14,m.y-12,28,24,8);ctx.fill();ctx.fillStyle='#fa5252';ctx.fillRect(m.x-3,m.y-7,6,14);ctx.fillRect(m.x-7,m.y-3,14,6);});
presents.forEach(pr=>{ctx.save();let ss=Math.max(0.3,1-pr.dropZ/260);ctx.fillStyle='rgba(0,0,0,0.18)';ctx.beginPath();ctx.ellipse(pr.x,pr.y+12,16*ss,8*ss,0,0,Math.PI*2);ctx.fill();let py=pr.y-pr.dropZ+(pr.dropZ<=0?Math.sin(t*3+pr.x)*2.5:0);if(pr.dropZ<=0){ctx.fillStyle='rgba(255,212,59,0.28)';ctx.beginPath();ctx.arc(pr.x,py,24+Math.sin(t*4)*4,0,Math.PI*2);ctx.fill();}ctx.translate(pr.x,py);ctx.fillStyle=pr.boxColor;ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(-14,-14,28,28,6);ctx.fill();ctx.stroke();ctx.fillStyle=pr.ribbonColor;ctx.fillRect(-3,-14,6,28);ctx.fillRect(-14,-3,28,6);ctx.beginPath();ctx.arc(-5,-16,4.5,0,Math.PI*2);ctx.arc(5,-16,4.5,0,Math.PI*2);ctx.fill();ctx.restore();});
orbs.forEach(o=>{ctx.fillStyle='#b2f2bb';ctx.beginPath();ctx.arc(o.x,o.y,3,0,Math.PI*2);ctx.fill();});
particles.forEach(p=>{ctx.save();ctx.globalAlpha=p.a;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.restore();});

if(appState!=='MENU'){
nutcrackerSoldiers.forEach(n=>{
if(n.phase<48){ctx.save();ctx.translate(n.x,n.y);ctx.strokeStyle='rgba(255,212,59,0.85)';ctx.lineWidth=3;ctx.shadowColor='#ffd43b';ctx.shadowBlur=10;ctx.beginPath();ctx.arc(0,0,27+n.phase*0.12,0,Math.PI*2);ctx.stroke();ctx.restore();}
drawNutcrackerSprite(n.x,n.y,n.anim||0,n.angle||0,1.05);
});
reindeerBombs.forEach(b=>{const secs=Math.max(0,Math.ceil(b.remaining/60));ctx.save();ctx.translate(b.x,b.y);ctx.fillStyle='rgba(0,0,0,0.18)';ctx.beginPath();ctx.ellipse(0,12,27,9,0,0,Math.PI*2);ctx.fill();ctx.font='900 32px Nunito';ctx.textAlign='center';ctx.textBaseline='middle';ctx.save();ctx.rotate(Math.PI/2);ctx.fillText('🦌',0,0);ctx.restore();ctx.fillStyle='#b4232b';ctx.font='900 20px Nunito';ctx.shadowColor='#fff';ctx.shadowBlur=5;ctx.fillText(String(secs),0,-34);ctx.restore();});
enemies.forEach(z=>{
let by=(z.sleep&&z.sleep>0)?0:Math.abs(Math.sin(t+z.seed))*3;ctx.save();ctx.translate(z.x,z.y-by);ctx.rotate(z.facing);
let bc=z.c1;if(z.sleep&&z.sleep>0)bc='#748ffc';else if(z.freeze&&z.freeze>0)bc='#e9ecef';else if(z.hit>10)bc='#fff';else if(z.burn>0)bc='#ff922b';else if(z.slow>0)bc='#a5d8ff';else if(globalDark)bc='#343a40';else if(z.adminZombie)bc='#000';
ctx.fillStyle=bc;ctx.beginPath();ctx.arc(0,0,z.r||14,0,Math.PI*2);ctx.fill();if(z.adminZombie){ctx.strokeStyle='#ff0000';ctx.lineWidth=2;ctx.stroke();}
ctx.fillStyle=(globalDark&&(!z.freeze||z.freeze<=0))?'#f03e3e':(z.adminZombie?'#ff0000':z.c2);ctx.beginPath();ctx.arc(-5,-4,3,0,Math.PI*2);ctx.arc(-3,4,2,0,Math.PI*2);ctx.fill();
ctx.strokeStyle=z.hit>10?'#fa5252':'#fff';ctx.lineWidth=3;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(2,-5);ctx.lineTo(6,-1);ctx.stroke();ctx.beginPath();ctx.moveTo(2,5);ctx.lineTo(6,1);ctx.stroke();ctx.restore();
if(z.sleep&&z.sleep>0){ctx.save();ctx.fillStyle='#dbe4ff';ctx.font='900 12px Nunito';ctx.textAlign='center';ctx.fillText('Zzz',z.x+8,z.y-(z.r||14)-8-Math.abs(Math.sin(t*2+z.seed))*5);ctx.restore();}
if(z.tier&&z.tier!=='green'&&z.hp<z.maxHp){let bw=(z.r||14)*2;ctx.fillStyle='rgba(0,0,0,0.45)';ctx.fillRect(z.x-bw/2,z.y-(z.r||14)-10,bw,4);ctx.fillStyle=z.tier==='red'?'#ff2a55':(z.tier==='orange'?'#fd7e14':'#fcc419');ctx.fillRect(z.x-bw/2,z.y-(z.r||14)-10,bw*Math.max(0,z.hp/z.maxHp),4);}
if(z.lightningAura&&Math.random()<0.2){ctx.save();ctx.translate(z.x,z.y);ctx.rotate(Math.random()*Math.PI*2);ctx.strokeStyle='#ffff00';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,z.r);ctx.lineTo(4,z.r+5);ctx.lineTo(-2,z.r+10);ctx.lineTo(2,z.r+15);ctx.stroke();ctx.restore();}
});
chromebookDrops.forEach(cb=>{ctx.save();ctx.translate(cb.x,cb.y+cb.dropY);ctx.rotate(cb.tilt);ctx.fillStyle='#37474f';ctx.strokeStyle='#8fd3ff';ctx.lineWidth=2;ctx.shadowColor='#8fd3ff';ctx.shadowBlur=12;ctx.beginPath();ctx.roundRect(-14,-10,28,17,3);ctx.fill();ctx.stroke();ctx.fillStyle='#90caf9';ctx.fillRect(-11,-7,22,11);ctx.fillStyle='#cfd8dc';ctx.beginPath();ctx.roundRect(-16,7,32,5,2);ctx.fill();ctx.restore();});

if(appState==='PLAY'){
shotCards.forEach(sc=>{ctx.save();ctx.translate(sc.x,sc.y);ctx.rotate(sc.spin);ctx.shadowColor=sc.red?'#ff2a55':'#111';ctx.shadowBlur=8;ctx.drawImage(aceSprites[sc.sIdx],-10,-14,20,28);ctx.restore();});
starBolts.forEach(sb=>{ctx.save();ctx.translate(sb.x,sb.y);ctx.rotate(t*4);ctx.fillStyle='#74c0fc';ctx.shadowColor='#b197fc';ctx.shadowBlur=12;ctx.beginPath();for(let k=0;k<8;k++){let rad=k%2===0?11:4,ang=(k*Math.PI)/4;if(k===0)ctx.moveTo(Math.cos(ang)*rad,Math.sin(ang)*rad);else ctx.lineTo(Math.cos(ang)*rad,Math.sin(ang)*rad);}ctx.closePath();ctx.fill();ctx.restore();});
missiles.forEach(m=>{ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.ang);ctx.fillStyle='#d62828';ctx.strokeStyle='#ffffff';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(-9,-4,18,8,4);ctx.fill();ctx.stroke();ctx.fillStyle='#ffffff';ctx.fillRect(-3,-4,4,8);ctx.fillStyle='#ffb703';ctx.beginPath();ctx.arc(-10,0,3.5+Math.sin(t*8)*1.5,0,Math.PI*2);ctx.fill();ctx.restore();});
}

[player,player2].forEach((p,idx)=>{
if(!p.active)return;let isP2=idx===1;
if(p.mochadaAura&&!p.dead){ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,p.radius+18+Math.sin(t*8)*8,0,Math.PI*2);ctx.fillStyle="rgba(224,49,49,0.16)";ctx.fill();ctx.strokeStyle="rgba(224,49,49,0.85)";ctx.lineWidth=2.5;ctx.stroke();for(let mi=0;mi<4;mi++){let ma=t*3+mi*Math.PI/2;ctx.fillStyle='#ff2a55';ctx.beginPath();ctx.arc(p.x+Math.cos(ma)*(p.radius+24),p.y+Math.sin(ma)*(p.radius+24),3,0,Math.PI*2);ctx.fill();}ctx.restore();}
if(p.brayden&&!p.dead){ctx.save();ctx.strokeStyle='rgba(252,196,25,0.45)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,p.radius+10+Math.sin(t*5)*4,0,Math.PI*2);ctx.stroke();ctx.restore();}
if(p.barrier&&!p.dead&&p.barrierRadius>p.radius+22){ctx.save();ctx.strokeStyle=p.barrierColor;ctx.lineWidth=3;ctx.shadowColor=p.barrierColor;ctx.shadowBlur=15;for(let layers=0;layers<3;layers++){ctx.beginPath();for(let k=0;k<=16;k++){let a=(Math.PI*2/16)*k+(t*(layers%2===0?2:-2)),rVar=p.barrierRadius+(Math.random()*14-7);if(k===0)ctx.moveTo(p.x+Math.cos(a)*rVar,p.y+Math.sin(a)*rVar);else ctx.lineTo(p.x+Math.cos(a)*rVar,p.y+Math.sin(a)*rVar);}ctx.closePath();ctx.stroke();}for(let ri=0;ri<6;ri++){let ra=t*1.5+ri*Math.PI/3;ctx.fillStyle='#fff';ctx.fillRect(p.x+Math.cos(ra)*p.barrierRadius-3,p.y+Math.sin(ra)*p.barrierRadius-3,6,6);}ctx.globalAlpha=0.15;ctx.fillStyle=p.barrierColor;ctx.beginPath();ctx.arc(p.x,p.y,p.barrierRadius,0,Math.PI*2);ctx.fill();ctx.restore();}
if(p.hasCelestial&&!p.dead){ctx.save();ctx.beginPath();ctx.arc(p.x,p.y,p.radius+15+Math.sin(t*5)*5,0,Math.PI*2);ctx.fillStyle="rgba(252,196,25,0.2)";ctx.fill();ctx.strokeStyle="rgba(252,196,25,0.5)";ctx.lineWidth=2;ctx.stroke();ctx.restore();}
if(p.adminOutput&&!p.dead){ctx.save();ctx.strokeStyle='#ffff00';ctx.lineWidth=2;ctx.shadowColor='#ff0000';ctx.shadowBlur=12;ctx.beginPath();for(let k=0;k<=8;k++){let a=(Math.PI*2/8)*k+t*3,r=p.radius+12+Math.random()*15;if(k===0)ctx.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);else ctx.lineTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);}ctx.closePath();ctx.stroke();ctx.restore();}
if(p.dead){
ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='#868e96';ctx.beginPath();ctx.roundRect(-12,-15,24,30,8);ctx.fill();ctx.fillStyle='#343a40';ctx.font='900 12px Nunito';ctx.textAlign='center';ctx.fillText('RIP',0,5);
if(appState==='COUNTDOWN'&&((!isP2&&player2.active&&!player2.dead)||(isP2&&!player.dead))){if(p.reviveTimer>0){ctx.fillStyle='#ff922b';ctx.fillText(`Reviving (${Math.ceil((180-p.reviveTimer)/60)})`,0,-25);}else{ctx.fillStyle='#40c057';ctx.fillText('STAND NEAR TO REVIVE',0,-25);}}ctx.restore();
}else{
for(let i=0;i<p.count;i++){
let ang=p.rot+(i*Math.PI*2/p.count);
ctx.strokeStyle=(p.swordTier>=5||p.hasMochadaShin)?'rgba(224,49,49,0.12)':(p.candyCaneEnchant?'rgba(214,40,40,0.10)':'rgba(0,0,0,0.04)');
ctx.lineWidth=p.len;ctx.beginPath();ctx.arc(p.x,p.y,p.radius+p.orbit+p.len/2,ang-0.8,ang,false);ctx.stroke();
ctx.save();ctx.translate(p.x,p.y);ctx.rotate(ang);
let mat=swordMaterials[Math.min(6,p.swordTier)],sOffset=p.radius+p.orbit;
if(p.aceCards){let cw=Math.max(20,p.len*0.72),ch=Math.max(28,p.len*0.95);ctx.translate(sOffset+p.len*0.55,0);ctx.rotate(Math.PI/2+Math.sin(t*3+i)*0.14);ctx.shadowColor=(i%4===1||i%4===2)?'#ff2a55':'#0dcaf0';ctx.shadowBlur=12;ctx.drawImage(aceSprites[i%4],-cw/2,-ch/2,cw,ch);}
else if(p.jingleBells){let bx=sOffset+p.len*0.65,br=Math.max(11,p.wid*0.85);ctx.strokeStyle='rgba(255,212,59,0.45)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(bx,0,br+5+Math.sin(t*6+i)*3,-0.9,0.9);ctx.stroke();ctx.strokeStyle='rgba(255,212,59,0.5)';ctx.beginPath();ctx.moveTo(sOffset,0);ctx.lineTo(bx-br,0);ctx.stroke();ctx.fillStyle='#fcc419';ctx.strokeStyle='#e67700';ctx.lineWidth=2.5;ctx.shadowColor='#ffd43b';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(bx,0,br,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.shadowBlur=0;ctx.strokeStyle='#5c3c00';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(bx-br*0.5,0);ctx.lineTo(bx+br*0.5,0);ctx.stroke();ctx.fillStyle='#5c3c00';ctx.beginPath();ctx.arc(bx,0,2.8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#d62828';ctx.beginPath();ctx.arc(bx-br*0.85,-3,4,0,Math.PI*2);ctx.arc(bx-br*0.85,3,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2b8a3e';ctx.beginPath();ctx.arc(bx-br*0.95,0,3.5,0,Math.PI*2);ctx.fill();}
else drawSwordBlade(ctx,p,mat,sOffset,t,lightPalette);
ctx.restore();
}
let pb=(Math.hypot(isP2?moveVecP2.x:moveVec.x,isP2?moveVecP2.y:moveVec.y)>0)?Math.abs(Math.sin(t*2))*3:0;
ctx.save();ctx.translate(p.x,p.y-pb);ctx.rotate(p.facing);
if(p.santaMech){let mr=p.radius;ctx.fillStyle='#ffb703';ctx.shadowColor='#ff2a55';ctx.shadowBlur=10;ctx.beginPath();ctx.arc(-mr*0.95,-mr*0.45,4+Math.sin(t*10)*2,0,Math.PI*2);ctx.arc(-mr*0.95,mr*0.45,4+Math.cos(t*10)*2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle=p.hitFlash>0?'#fff':'#2b8a3e';ctx.strokeStyle='#ffb703';ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(-mr*0.5,-mr*1.18,mr*0.98,mr*0.56,5);ctx.fill();ctx.stroke();ctx.beginPath();ctx.roundRect(-mr*0.5,mr*0.62,mr*0.98,mr*0.56,5);ctx.fill();ctx.stroke();ctx.fillStyle='#ff2a55';ctx.beginPath();ctx.arc(mr*0.48,-mr*0.9,3.8,0,Math.PI*2);ctx.arc(mr*0.48,mr*0.9,3.8,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.hitFlash>0?'#fff':(p.shadowMode>0?'#000':'#d62828');ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(-mr*0.85,-mr*0.85,mr*1.7,mr*1.7,10);ctx.fill();ctx.stroke();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(mr*0.15,-mr*0.6,mr*0.45,mr*1.2,6);ctx.fill();ctx.fillStyle='#ffb703';ctx.shadowColor='#ffb703';ctx.shadowBlur=12;ctx.beginPath();ctx.roundRect(mr*0.28,-mr*0.42,mr*0.35,mr*0.84,4);ctx.fill();ctx.shadowBlur=0;}
else{if(p.shadowMode>0){ctx.fillStyle='#000';ctx.shadowColor='#cc5de8';ctx.shadowBlur=15;}else if(p.hitFlash>0)ctx.fillStyle='#fff';else ctx.fillStyle=admin.god?'#fcc419':(isP2?'#fa5252':'#339af0');ctx.beginPath();ctx.arc(0,0,p.radius,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.shadowMode>0?'#cc5de8':(isP2?'#c92a2a':'#1864ab');ctx.beginPath();ctx.roundRect(2,-8,12,16,8);ctx.fill();}
ctx.restore();drawSantaHat(ctx,p.x,p.y-pb,p.radius);
if(p.nutcrackerArmy){
const totalSoldiers=2+(p.nutcrackerArmyLvl||1);
const chasingSoldiers=nutcrackerSoldiers.filter(n=>n.owner===p&&n.phase>=48).length;
for(let si=chasingSoldiers;si<totalSoldiers;si++){
const a=t*1.5+si*Math.PI*2/totalSoldiers;
const bob=Math.abs(Math.sin(t*5+si))*3;
const nx=p.x+Math.cos(a)*(p.radius+38);
const ny=p.y+Math.sin(a)*(p.radius+38)-bob;
drawNutcrackerSprite(nx,ny,t*2+si*1.7,a+Math.PI/2,0.9);
}
}
if(p.rudolphRevenge&&p.rudolphFlash>0){let rAng=p.rudolphAngle||p.facing,dist=(35-p.rudolphFlash)*10;ctx.save();ctx.translate(p.x+Math.cos(rAng)*(54+dist*0.35),p.y+Math.sin(rAng)*(54+dist*0.35));ctx.rotate(rAng);ctx.strokeStyle='rgba(255,42,85,0.45)';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-90,0);ctx.lineTo(15,0);ctx.stroke();ctx.fillStyle='#8b5a2b';ctx.beginPath();ctx.ellipse(0,0,24,12,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d4a373';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(10,-8);ctx.lineTo(16,-18);ctx.lineTo(22,-16);ctx.moveTo(10,-8);ctx.lineTo(12,-19);ctx.stroke();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(17,-4,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ff2a55';ctx.shadowColor='#ff0000';ctx.shadowBlur=22;ctx.beginPath();ctx.arc(24,-4,5,0,Math.PI*2);ctx.fill();ctx.restore();}
}
});
}
ctx.restore();

slashes.forEach(sl=>{ctx.save();ctx.translate(sl.x,sl.y);ctx.rotate(sl.ang);ctx.globalAlpha=sl.life;ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(0,0,25,3,0,0,Math.PI*2);ctx.fill();ctx.restore();});
lightnings.forEach(l=>{ctx.save();ctx.strokeStyle='#ffff00';ctx.lineWidth=3;ctx.shadowColor='#fff';ctx.shadowBlur=10;ctx.beginPath();ctx.moveTo(l.x1,l.y1);let dx=(l.x2-l.x1)/4,dy=(l.y2-l.y1)/4;for(let i=1;i<4;i++)ctx.lineTo(l.x1+dx*i+(Math.random()-0.5)*30,l.y1+dy*i+(Math.random()-0.5)*30);ctx.lineTo(l.x2,l.y2);ctx.stroke();ctx.restore();});
damageTexts.forEach(d=>{ctx.save();ctx.globalAlpha=d.a;ctx.translate(d.x,d.y);ctx.scale(d.scale,d.scale);ctx.fillStyle='#fff';ctx.font='900 18px Nunito';ctx.textAlign='center';ctx.shadowColor='rgba(0,0,0,0.5)';ctx.shadowBlur=4;ctx.shadowOffsetY=2;ctx.fillText(d.v,0,0);ctx.restore();});

if(appState==='PLAY'||appState==='COUNTDOWN'){
let cx=cameraX+canvas.width/(isDynamicSplit?4:2),cy=cameraY+canvas.height/2;
medkits.forEach(m=>drawWaypoint(ctx,cx,cy,m.x,m.y,'#40c057','✚'));
presents.forEach(pr=>drawWaypoint(ctx,cx,cy,pr.x,pr.y,'#d62828','🎁'));
let me=ownerId===1?player:player2,other=ownerId===1?player2:player;
if(me.active&&me.shrine&&me.shrine.active)drawWaypoint(ctx,cx,cy,me.shrine.x,me.shrine.y,'#ffd43b','⛩️');
if(coopMode&&other.active&&other.dead&&!me.dead)drawWaypoint(ctx,cx,cy,other.x,other.y,'#e03131','🪦');
}
ctx.restore();
}

function render(){
if(appState==='DYING'||appState==='DEAD'||appState==='WIN'){
ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.save();ctx.translate(-cam.x,-cam.y);
if(!shattered&&appState!=='WIN'){if(!player.dead){ctx.save();ctx.translate(player.x,player.y);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,player.radius,0,Math.PI*2);ctx.fill();ctx.restore();}if(coopMode&&player2.active&&!player2.dead){ctx.save();ctx.translate(player2.x,player2.y);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,player2.radius,0,Math.PI*2);ctx.fill();ctx.restore();}}
else if(appState!=='WIN')particles.forEach(p=>{ctx.save();ctx.globalAlpha=p.a;ctx.fillStyle=p.c;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.restore();});
ctx.restore();return;
}
let globalDark=(player.shadowMode>0)||(coopMode&&player2.active&&player2.shadowMode>0);
ctx.fillStyle=adminWeather?"#300":(globalDark?"rgba(7,11,20,0.95)":(villageMode?"#d8ecfa":"#e5f1fc"));ctx.fillRect(0,0,canvas.width,canvas.height);
if(coopMode&&(appState==='PLAY'||appState==='COUNTDOWN'||appState==='PAUSED'||appState==='DRAFT')){
if(isDynamicSplit){
let hw=canvas.width/2;ctx.save();ctx.beginPath();ctx.rect(0,0,hw,canvas.height);ctx.clip();drawWorldScene(cam.x,cam.y,1);ctx.restore();
ctx.fillStyle="#070b14";ctx.fillRect(hw-3,0,6,canvas.height);ctx.save();ctx.beginPath();ctx.rect(hw,0,hw,canvas.height);ctx.clip();ctx.translate(hw,0);
if(!player2.active){ctx.fillStyle="#111";ctx.fillRect(0,0,hw,canvas.height);ctx.fillStyle="#fff";ctx.font="900 22px Nunito";ctx.textAlign="center";ctx.fillText("Waiting For Controller 2",hw/2,canvas.height/2-15);ctx.fillStyle="#868e96";ctx.font="800 14px Nunito";ctx.fillText("(Press A or Start on P2 to begin)",hw/2,canvas.height/2+15);}
else drawWorldScene(cam2.x,cam2.y,2);ctx.restore();
}else drawWorldScene(cam.x,cam.y,1);
}else drawWorldScene(cam.x,cam.y,1);

ctx.save();
if(!adminWeather&&!globalDark){let mg=ctx.createRadialGradient(canvas.width/2,canvas.height/2,Math.min(canvas.width,canvas.height)*0.28,canvas.width/2,canvas.height/2,Math.max(canvas.width,canvas.height)*0.72);mg.addColorStop(0,'rgba(255,255,255,0)');mg.addColorStop(1,villageMode?'rgba(210,236,255,0.34)':'rgba(220,240,255,0.16)');ctx.fillStyle=mg;ctx.fillRect(0,0,canvas.width,canvas.height);}
ctx.strokeStyle=adminWeather?'rgba(255,140,140,0.22)':'rgba(255,255,255,0.34)';
windStreaks.forEach(ws=>{ctx.globalAlpha=ws.alpha;ctx.lineWidth=ws.thick;ctx.beginPath();ctx.moveTo(ws.x,ws.y);ctx.lineTo(ws.x+ws.len,ws.y-ws.len*0.22);ctx.stroke();});
snowflakes.forEach(sf=>{ctx.globalAlpha=villageMode?Math.min(1,sf.alpha*1.25):sf.alpha;ctx.fillStyle=adminWeather?'#ff8787':'#ffffff';if(sf.layer===2){ctx.save();ctx.translate(sf.x,sf.y);ctx.rotate(-0.32);ctx.beginPath();ctx.ellipse(0,0,sf.r*1.65,sf.r*0.75,0,0,Math.PI*2);ctx.fill();ctx.restore();}else{ctx.beginPath();ctx.arc(sf.x,sf.y,sf.r,0,Math.PI*2);ctx.fill();}});
ctx.restore();

if(adminWeather){ctx.fillStyle="rgba(150,0,0,0.25)";ctx.fillRect(0,0,canvas.width,canvas.height);if(Math.random()<0.015){ctx.fillStyle="rgba(255,0,0,0.4)";ctx.fillRect(0,0,canvas.width,canvas.height);}}

if(mochadaCutscene.active&&(appState==='PLAY'||appState==='COUNTDOWN')){
let cx=0,cy=0,cw=canvas.width,ch=canvas.height,sd=true;if(coopMode&&isDynamicSplit){cw=canvas.width/2;if(mochadaCutscene.owner===1)cx=0;else if(mochadaCutscene.owner===2)cx=canvas.width/2;else sd=false;}
if(sd){
let tm=mochadaCutscene.timer,mx=cx+cw/2,my=cy+ch/2,ba=tm>205?(240-tm)/35:(tm<55?tm/55:0.92);
ctx.save();ctx.beginPath();ctx.rect(cx,cy,cw,ch);ctx.clip();ctx.fillStyle=`rgba(12,2,6,${Math.min(0.94,Math.max(0,ba))})`;ctx.fillRect(cx,cy,cw,ch);
if(tm>55){let rr=55+Math.sin(tm*0.25)*14;ctx.strokeStyle='rgba(224,49,49,0.55)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(mx,my,rr,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='rgba(255,212,59,0.35)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(mx,my,rr+28,0,Math.PI*2);ctx.stroke();for(let sp=0;sp<14;sp++){let sa=(sp/14)*Math.PI*2+tm*0.03;ctx.strokeStyle='rgba(255,80,80,0.28)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(mx+Math.cos(sa)*90,my+Math.sin(sa)*90);ctx.lineTo(mx+Math.cos(sa)*cw,my+Math.sin(sa)*ch);ctx.stroke();}}
if(tm<=215&&tm>88&&mochadaCutscene.cuts){mochadaCutscene.cuts.forEach(c=>{if(tm<=c.triggerAt){let age=c.triggerAt-tm,alpha=Math.max(0.15,1-age/55),px=cx+cw*(0.2+c.xOff*0.6),py=cy+ch*(0.2+c.yOff*0.6);ctx.save();ctx.translate(px,py);ctx.rotate(c.ang);ctx.globalAlpha=alpha;ctx.strokeStyle='#ffffff';ctx.shadowColor='#e03131';ctx.shadowBlur=18;ctx.lineWidth=Math.max(2,12-age*0.35);ctx.beginPath();ctx.moveTo(-cw,0);ctx.lineTo(cw,0);ctx.stroke();ctx.restore();}});}
if(tm<=195&&tm>35){let jx=(Math.random()-0.5)*(tm<=92&&tm>72?14:4),jy=(Math.random()-0.5)*(tm<=92&&tm>72?14:4);ctx.fillStyle='#ffffff';ctx.font='900 44px Nunito';ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='#e03131';ctx.shadowBlur=22;ctx.fillText("MOCHADA SHIN",mx+jx,my+jy);ctx.font='900 14px Nunito';ctx.fillStyle='#ffd43b';ctx.shadowBlur=8;ctx.fillText(tm>88?"⚡ CRIMSON DOMAIN ⚡":"🗡️ JUDGMENT CUT 🗡️",mx,my+38);}
if(tm<=88&&tm>60){let fl=(tm-60)/28;ctx.fillStyle=`rgba(255,255,255,${fl*0.75})`;ctx.fillRect(cx,cy,cw,ch);ctx.strokeStyle='#ffd43b';ctx.shadowColor='#e03131';ctx.shadowBlur=30;ctx.lineWidth=18*fl;ctx.beginPath();ctx.moveTo(cx-20,my+40);ctx.lineTo(cx+cw+20,my-40);ctx.stroke();}
ctx.restore();
}
}
if(touch.active&&appState!=='MENU'&&appState!=='DEAD'&&appState!=='DYING'&&appState!=='WIN'&&appState!=='PAUSED'){ctx.fillStyle="rgba(0,0,0,0.06)";ctx.beginPath();ctx.arc(touch.sx,touch.sy,35,0,Math.PI*2);ctx.fill();ctx.fillStyle="rgba(214,40,40,0.8)";ctx.beginPath();ctx.arc(touch.cx,touch.cy,12,0,Math.PI*2);ctx.fill();}
}

function loop(){update();render();requestAnimationFrame(loop);}
window.onload=()=>{simulateLoad();requestAnimationFrame(loop);};