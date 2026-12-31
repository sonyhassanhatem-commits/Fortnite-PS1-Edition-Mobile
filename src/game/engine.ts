import * as THREE from 'three';
import { buildArena1v1, BuiltArena } from './arena';
import { AudioManager, FootstepSurface } from './audio';
import {
  assignControllersToPlayers,
  emptyGamepadSnapshot,
  GamepadSnapshot,
  GamepadTracker,
  getConnectedControllerCount,
} from './gamepad';
import {
  animateCharacterRig,
  applyLobbyIdlePose,
  CharacterRig,
  createBattleBusModel,
  createCharacterRig,
  createChestModel,
  createConsumableModel,
  createEliminationDroneModel,
  createForageModel,
  createLaunchPadModel,
  createLlamaModel,
  createStylizedRebootVanModel,
  createSupplyDropModel,
  createWeaponModel,
} from './models';
import { ClientPlatform, netClient, SyncedBuildRecord, SyncedFireEvent, SyncedPlayerState } from './netClient';
import { applyPs1MaterialEffect, setPs1ShaderSettings } from './ps1Shader';
import { getItemSpriteTexture, getRarityGlowTexture } from './sprites';
import {
  classifyHarvestMaterial,
  computeVehicleRamOutcome,
  createVehicleInstance,
  isActorAtopVehicle,
  loadVehicleTemplate,
  resolveActorAgainstVehicle,
  stepVehicleAirStunt,
  stepVehicleDrive,
  stepVehicleRiderCarry,
  VEHICLE_SPECS,
  VehicleKind,
} from './vehicles';
import {
  addItemToInventory,
  applyConsumable,
  applyControllerAimAssist,
  applyDamageToVitals,
  applyEliminationSiphon,
  ARENA_FLOOR_Y,
  ArenaWallEntry,
  BOSS_VAULT_SPOTS,
  BOT_DIFFICULTY_PROFILES,
  BUILD_COST,
  BUILD_GRID_SIZE,
  BUILD_WALL_HEIGHT,
  BuildPlacement,
  canAffordBuild,
  canDropSlotItem,
  canUseConsumable,
  checkMatchOutcome,
  checkRocketRideMount,
  CHEST_HOLD_DURATION,
  chooseBotTacticalBuild,
  computeBotAimStep,
  computeBotDropProgress,
  computeBotFlankPoint,
  computeDamageDirectionAngle,
  computeDropPosition,
  computeFlintKnockImpulse,
  computeGrapplePullVelocity,
  computeHealthScaledAccuracy,
  computeLobbySquadSlots,
  computeMatchSummary,
  computeRocketJumpImpulse,
  computeShockwaveImpulse,
  computeStormGuidePoint,
  computeWeaponDamage,
  computeWeaponRecoilKick,
  createInitialStorm,
  cycleBuildEditState,
  decayRecoil,
  DUO_BLEEDOUT_SECONDS,
  DUO_REVIVE_DURATION,
  DUO_REVIVE_HEALTH,
  DUO_REVIVE_RANGE,
  formatKeyCodeLabel,
  computeMobileRenderBudget,
  computeOnlineDuoOutcome,
  getBuildEditLabel,
  getIslandPois,
  getNearestPOI,
  getResolutionForQuality,
  isFriendlyOnlineTarget,
  MobileRenderBudget,
  shouldSkipDistantBotUpdate,
  groundHeightAt,
  GUN_GAME_LADDER,
  isInWater,
  isInsideStorm,
  isTypingTarget,
  LobbySquadSlot,
  MATERIAL_MAX_HP,
  REBOOT_VAN_HOLD_SECONDS,
  REBOOT_VAN_RANGE,
  REBOOT_VAN_SPOTS,
  reloadWeaponItem,
  resolveKeybindCode,
  resolveNextAvailableMaterial,
  computeChugSplashHeal,
  computeHammerSlamImpulse,
  EXOTIC_WEAPON_IDS,
  rollChestWeaponLoot,
  rollFloorWeaponId,
  rollFloorWeaponRarity,
  rollNaturalFloorLootCategory,
  rollSupplyDropWeaponLoot,
  shouldSpawnNaturalFloorDrop,
  snapToBuildGrid,
  stepDownedState,
  stepPitchWithArrows,
  stepStorm,
  stepYawWithArrows,
  TEAM_RUMBLE_GOAL,
  WATER_LEVEL,
  AIM_SPEED,
  CROUCH_SPEED,
  findMantleLedge,
  MANTLE_DURATION,
  MantleLedge,
  resolveWeaponAnimStyle,
  RUN_SPEED,
  sampleMantleArc,
  SLIDE_ENTRY_BOOST,
  SLIDE_JUMP_BOOST,
  SLIDE_JUMP_GRAVITY,
  SLIDE_JUMP_VY,
  SLIDE_TRIGGER_SPEED,
  STAMINA_MAX,
  computeSlideJumpLaunch,
  stepSlideJumpAir,
  stepSlidePhysics,
  stepStamina,
  TACTICAL_SPRINT_SPEED,
  computeTouchLookRotation,
  emptyTouchInputState,
  evaluateMobileAutoShoot,
  stepSmoothedTouchLook,
} from './rules';
import { loadProgression, recordMatchProgression, saveProgression } from './progression';
import { createPS1TextureBank, PS1TextureBank } from './textures';
import {
  AIState,
  AmmoCounts,
  BuildEditState,
  BuildPieceType,
  BUS_ALTITUDE,
  CharacterAnimState,
  CONSUMABLE_DEFS,
  ConsumableId,
  DamageDirectionUI,
  DamageNumberUI,
  EMOTES,
  EmoteId,
  GameMode,
  GameScreen,
  GameSettings,
  GLIDER_AUTO_DEPLOY_ALTITUDE,
  GLIDER_MIN_SKYDIVE_TIME,
  GLIDER_UNLOCK_ALTITUDE,
  ExtraPlayerHUD,
  GliderStyleId,
  HUDState,
  InventoryItem,
  ISLAND_HALF_SIZE,
  IslandMapId,
  KeybindAction,
  KillFeedEntry,
  LAUNCH_PAD_TRIGGER_RADIUS,
  LAUNCH_PAD_VELOCITY,
  LobbyPoseId,
  MaterialCounts,
  MaterialType,
  PickaxeStyleId,
  RARITY_COLORS,
  RARITY_MULT,
  Rarity,
  SHOCKWAVE_FUSE_DELAY,
  SKINS,
  SkinId,
  StormState,
  TouchInputState,
  WEAPON_DEFS,
  WeaponDef,
  WeaponId,
} from './types';
import { buildBattleRoyaleWorld, BuiltWorld, HarvestableObject, WorldCollider } from './world';

const BOT_NAMES = [
  'PS1_Jonesy',
  'TiltedTim99',
  'DustyDave',
  'RetroRamirez',
  'PolygonPete',
  'AffineAlex',
  'LootLakeLou',
  'StormChaser98',
  'PixelKnight',
  'CRT_Warrior',
  'WailingWill',
  'MemoryCard8MB',
  'VramVictor',
  'GreasyGreg',
  'TomatoTony',
  'SaltySam99',
  'RetailRick',
  'FatalFred',
  'BlobVanDam',
  'BananaBoi',
  'DriftKing99',
  'BriteSparkle',
  'OmegaOverlord',
  'FishyFred',
  'AnarchyAndy',
  'PleasantPaul',
  'FlushFrank',
  'SnobbySteve',
  'CanyonCarl',
  'MirageMia',
  'CinderChad',
  'SaltFlatStan',
  'SunburstSue',
  'IronworkIke',
  'PineRidgePat',
  'MesaMason',
  'DriftwoodDan',
  'NomadNina',
  'DuneDexter',
  'CactusCole',
  'HoodooHank',
  'DustStormDev',
];

interface LootPickup {
  id: string;
  mesh: THREE.Group;
  kind: 'weapon' | 'consumable' | 'ammo' | 'material';
  item?: InventoryItem;
  ammoType?: keyof AmmoCounts;
  ammoAmount?: number;
  materialType?: MaterialType;
  materialAmount?: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

interface ChestEntity {
  id: string;
  group: THREE.Group;
  lid: THREE.Group;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  openAnim: number;
}

interface SupplyDropEntity {
  id: string;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  targetY: number;
  landed: boolean;
  opened: boolean;
}

interface LlamaEntity {
  id: string;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  opened: boolean;
}

interface LaunchPadEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  cooldown: number;
  bounceAnim: number;
}

interface RemotePeer {
  id: string;
  name: string;
  skinId: SkinId;
  pickaxeStyle: PickaxeStyleId;
  gliderStyle: GliderStyleId;
  rig: CharacterRig;
  labelSprite: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  yaw: number;
  targetYaw: number;
  animState: CharacterAnimState;
  weaponId: WeaponId | null;
  rarity: Rarity;
  emoteId: EmoteId | null;
  alive: boolean;
  health: number;
  shield: number;
  teamId?: number;
  platform?: ClientPlatform;
  downed?: boolean;
  bleedOut?: number;
  reviveProgress?: number;
  rebootCardActive?: boolean;
  lastSeen: number;
}

interface ForageEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  kind: 'mushroom' | 'apple';
  collected: boolean;
}

interface PlacedStructure {
  id: string;
  key: string;
  piece: BuildPieceType;
  material: MaterialType;
  editState: BuildEditState;
  rotY: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  colliderIds: string[];
  x: number;
  y: number;
  z: number;
  age: number;
}

interface ProjectileEntity {
  uid: string;
  kind: 'rocket' | 'grenade' | 'boogie' | 'shockwave' | 'boom_bolt' | 'chug_splash';
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  weaponName: string;
  age: number;
  ownerId: string;
  damage: number;
  splashRadius: number;
  structureDamage: number;
  armed?: boolean;
  fuseTimer?: number;
  ringMesh?: THREE.Mesh;
  launchDirX?: number;
  launchDirZ?: number;
  lastBeepPhase?: number;
}

interface TracerBeam {
  line: THREE.Line;
  age: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  age: number;
  life: number;
  color: THREE.Color;
  scale: number;
}

interface EliminationDroneEntity {
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  baseY: number;
  age: number;
  duration: number;
  targetRig: CharacterRig;
  isPlayer: boolean;
  pulseAccum: number;
}

interface BotActor {
  id: string;
  name: string;
  skinId: SkinId;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  grounded: boolean;
  state: AIState;
  animState: CharacterAnimState;
  weaponId: WeaponId;
  rarity: Rarity;
  ammoInMag: number;
  reloadTimer: number;
  fireCooldown: number;
  decisionTimer: number;
  targetX: number;
  targetZ: number;
  targetBotId: string | null;
  accuracy: number;
  aggression: number;
  strafeDir: number;
  koTimer: number;
  hitFlashTimer: number;
  shootTimer: number;
  boogieTimer: number;
  buildCooldown: number;
  jumpCooldown?: number;
  avoidDir?: number;
  avoidTimer?: number;
  stuckTimer?: number;
  stuckCount?: number;
  lastProgressX?: number;
  lastProgressZ?: number;
  aimReactionTimer?: number;
  lastTargetId?: string | null;
  burstShotsLeft?: number;
  burstCooldown?: number;
  aiTickOffset: number;
  dropAtBusProgress: number;
  targetPoiIdx: number;
  archetype?: 'rusher' | 'builder' | 'sniper' | 'looter' | 'flanker' | 'survivor';
  healTimer?: number;
  mats?: number;
  crouchTimer?: number;
  isBoss?: boolean;
  bossBadge?: THREE.Sprite;
  flankTimer?: number;
  flankSide?: number;
  team?: 'blue' | 'red';
  gunGameLevel?: number;
  respawnTimer?: number;
}

// Pre-allocated scratch math vectors (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HUDState) => void;
  private onMinimapReady: (canvas: HTMLCanvasElement) => void;
  public audio = new AudioManager();

  private renderer!: THREE.WebGLRenderer;
  private renderTarget!: THREE.WebGLRenderTarget;
  private quadScene!: THREE.Scene;
  private quadCam!: THREE.OrthographicCamera;
  private quadMat!: THREE.ShaderMaterial;
  private isSoftwareGl = false;

  private lobbyScene!: THREE.Scene;
  private lobbyCam!: THREE.PerspectiveCamera;
  private lobbyRig!: CharacterRig;
  private lobbyP2Rig!: CharacterRig;
  private lobbyP2Silhouette!: CharacterRig;
  private lobbyPad2Inner!: THREE.Mesh;
  private lobbySlotRigs: CharacterRig[] = [];
  private lobbySlotSilhouettes: CharacterRig[] = [];
  private lobbySlotPadInners: THREE.Mesh[] = [];
  private lobbySlotAuras: THREE.Mesh[] = [];
  private lobbySlotSkins: SkinId[] = ['ramirez', 'jonesy', 'ramirez', 'ramirez'];
  private lobbyLocalSlotIndex = 0;
  private lobbyPartyMembers: { playerId: string; displayName: string; skinId: string }[] = [];
  private lobbyPartyHostId: string | null = null;
  private lobbyMyPlayerId = '';
  private lobbyMyDisplayName = 'You';

  private worldScene!: THREE.Scene;
  private worldCam!: THREE.PerspectiveCamera;
  private p2Cam!: THREE.PerspectiveCamera;
  private textures!: PS1TextureBank;
  private builtWorld!: BuiltWorld;

  private settings: GameSettings;
  private screen: GameScreen = 'title';
  private frameId = 0;
  private destroyed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;

  // Player 1 state
  private playerRig!: CharacterRig;
  private px = 12;
  private py = 3;
  private pz = 10;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = -Math.PI / 2; // facing Dusty Depot on autostart
  private pPitch = 0.08;
  private pGrounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private pHealth = 100;
  private pMaxHealth = 100;
  private pShield = 0;
  private pMaxShield = 100;
  private pAlive = true;
  private p1Downed = false;
  private p1BleedOut = 0;
  private p1ReviveProgress = 0;
  private pAnimState: CharacterAnimState = 'idle';
  private pLandTimer = 0;
  private pHitFlashTimer = 0;
  private pShootTimer = 0;
  private pBoogieTimer = 0;
  private pFallImmune = false;
  private pRidingRocketId: string | null = null;
  private footstepAccum = 0;
  private cameraDist = 3.8;
  private cameraTrauma = 0;
  private currentFov = 68;
  private pRecoilPitch = 0;
  private pRecoilYaw = 0;
  private pGrapple: { targetX: number; targetY: number; targetZ: number; line: THREE.Line; elapsed: number; isIcy?: boolean } | null = null;
  private pActionAnim: { state: 'hammer_slam' | 'hammer_bounce' | 'blade_slash' | 'shockwave_throw'; timer: number; duration: number } | null = null;
  private pPendingHammerSlam = 0;
  private pIcySlideTimer = 0;
  private pFovKick = 0;
  private pStamina = STAMINA_MAX;
  private pStaminaRegenDelay = 0;
  private pSprintExhausted = false;
  private pIsTacticalSprinting = false;
  private pSlide: { active: boolean; dirX: number; dirZ: number; speed: number; timer: number; slopeGrade: number } = {
    active: false,
    dirX: 0,
    dirZ: -1,
    speed: 0,
    timer: 0,
    slopeGrade: 0,
  };
  private pSlideJumpActive = false;
  private pMantle: { ledge: MantleLedge; timer: number; duration: number } | null = null;
  private pMantleCooldown = 0;
  private pPrevCrouchKeyHeld = false;
  private pTurnLean = 0;
  private pPrevMoveYaw = 0;
  private pCamEyeH = 1.56;
  private pCamRoll = 0;
  private pCamBobPhase = 0;
  private pCamLandDip = 0;
  private pDustAccum = 0;

  // Player 2 Split-Screen state
  private twoPlayerMode = false;
  private p2Rig!: CharacterRig;
  private p2x = 18;
  private p2y = 3;
  private p2z = 34;
  private p2vx = 0;
  private p2vy = 0;
  private p2vz = 0;
  private p2Yaw = 0;
  private p2Pitch = 0.08;
  private p2Grounded = true;
  private p2Coyote = 0;
  private p2JumpBuffer = 0;
  private p2Health = 100;
  private p2MaxHealth = 100;
  private p2Shield = 0;
  private p2MaxShield = 100;
  private p2Alive = false;
  private p2Downed = false;
  private p2BleedOut = 0;
  private p2ReviveProgress = 0;
  private p2AnimState: CharacterAnimState = 'idle';
  private p2LandTimer = 0;
  private p2HitFlashTimer = 0;
  private p2ShootTimer = 0;
  private p2BoogieTimer = 0;
  private p2FallImmune = false;
  private p2RidingRocketId: string | null = null;
  private p1RidingVehicleId: string | null = null;
  private p2RidingVehicleId: string | null = null;
  private p2ActiveVehicleId: string | null = null;
  private p2CameraDist = 3.75;
  private p2CurrentFov = 68;
  private p2RecoilPitch = 0;
  private p2RecoilYaw = 0;
  private p2Grapple: { targetX: number; targetY: number; targetZ: number; line: THREE.Line; elapsed: number; isIcy?: boolean } | null = null;
  private p2ActionAnim: { state: 'hammer_slam' | 'hammer_bounce' | 'blade_slash' | 'shockwave_throw'; timer: number; duration: number } | null = null;
  private p2PendingHammerSlam = 0;
  private p2IcySlideTimer = 0;
  private p2FootstepAccum = 0;
  private p2Stamina = STAMINA_MAX;
  private p2StaminaRegenDelay = 0;
  private p2SprintExhausted = false;
  private p2IsTacticalSprinting = false;
  private p2Slide: { active: boolean; dirX: number; dirZ: number; speed: number; timer: number; slopeGrade: number } = {
    active: false,
    dirX: 0,
    dirZ: -1,
    speed: 0,
    timer: 0,
    slopeGrade: 0,
  };
  private p2SlideJumpActive = false;
  private p2Mantle: { ledge: MantleLedge; timer: number; duration: number } | null = null;
  private p2MantleCooldown = 0;
  private p2PrevCrouchKeyHeld = false;
  private p2TurnLean = 0;
  private p2PrevMoveYaw = 0;
  private p2CamEyeH = 1.56;
  private p2CamRoll = 0;
  private p2CamBobPhase = 0;
  private p2CamLandDip = 0;
  private p2DustAccum = 0;
  private p2Gamepad = new GamepadTracker();
  private p2GamepadSnap: GamepadSnapshot = emptyGamepadSnapshot();
  private p2Slots: (InventoryItem | null)[] = [];
  private p2ActiveSlot = 0;
  private p2ActiveEmote: EmoteId | null = null;
  private p2EmoteIndex = 0;
  private p2Ammo: AmmoCounts = { light: 36, medium: 30, shells: 10, heavy: 4, rockets: 2 };
  private p2Materials: MaterialCounts = { wood: 90, stone: 30, metal: 20 };
  private p2FireCooldown = 0;
  private p2IsReloading = false;
  private p2ReloadTimer = 0;
  private p2ReloadTotal = 1;
  private p2IsUsingConsumable = false;
  private p2ConsumableTimer = 0;
  private p2ConsumableTotal = 1;
  private p2BuildMode = false;
  private p2SelectedBuildPiece: BuildPieceType = 'wall';
  private p2SelectedMaterial: MaterialType = 'wood';
  private p2BuildCooldown = 0;
  private p2IsGliding = false;
  private p2SkydiveElapsed = 0;
  private p2Eliminations = 0;
  private p2HitmarkerTimer = 0;
  private p2HitmarkerHeadshot = false;
  private p2DamageFlashTimer = 0;
  private p2StormDamageAccum = 0;
  private p2OnBus = false;
  private p2Dropping = false;

  // Multi-Controller & 3P/4P Split-Screen state
  private splitPlayerCount: 1 | 2 | 3 | 4 = 1;
  private gamepadTracker = new GamepadTracker();
  private p1GamepadSnap: GamepadSnapshot = emptyGamepadSnapshot();
  private connectedControllers = 0;
  private p1CrouchToggled = false;
  private p2CrouchToggled = false;
  private extraPlayers: Array<{
    slotNum: 3 | 4;
    rig: CharacterRig;
    cam: THREE.PerspectiveCamera;
    buildPreviewGroup: THREE.Group;
    buildPreviewMat: THREE.MeshBasicMaterial;
    buildPreviewMeshes: Record<BuildPieceType, THREE.Mesh>;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    yaw: number;
    pitch: number;
    grounded: boolean;
    coyote: number;
    jumpBuffer: number;
    crouchToggled: boolean;
    health: number;
    maxHealth: number;
    shield: number;
    maxShield: number;
    alive: boolean;
    downed: boolean;
    bleedOut: number;
    reviveProgress: number;
    onBus: boolean;
    dropping: boolean;
    isGliding: boolean;
    skydiveElapsed: number;
    animState: CharacterAnimState;
    landTimer: number;
    hitFlashTimer: number;
    shootTimer: number;
    boogieTimer: number;
    recoilPitch: number;
    recoilYaw: number;
    cameraDist: number;
    currentFov: number;
    slots: (InventoryItem | null)[];
    activeSlot: number;
    ammo: AmmoCounts;
    materials: MaterialCounts;
    fireCooldown: number;
    isReloading: boolean;
    reloadTimer: number;
    reloadTotal: number;
    isUsingConsumable: boolean;
    consumableTimer: number;
    consumableTotal: number;
    buildMode: boolean;
    selectedBuildPiece: BuildPieceType;
    selectedMaterial: MaterialType;
    buildCooldown: number;
    eliminations: number;
    hitmarkerTimer: number;
    hitmarkerHeadshot: boolean;
    damageFlashTimer: number;
    stormDamageAccum: number;
    respawnTimer: number;
    activeEmote: EmoteId | null;
    emoteIndex: number;
    gamepadSnap: GamepadSnapshot;
  }> = [];

  // Inventory & weapons
  private slots: (InventoryItem | null)[] = [];
  private activeSlot = 0;
  private ammo: AmmoCounts = { light: 30, medium: 30, shells: 10, heavy: 4, rockets: 2 };
  private materials: MaterialCounts = { wood: 80, stone: 30, metal: 20 };
  private fireCooldown = 0;
  private burstRemaining = 0;
  private burstTimer = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private reloadTotal = 1;
  private isUsingConsumable = false;
  private consumableTimer = 0;
  private consumableTotal = 1;
  private hitmarkerTimer = 0;
  private hitmarkerHeadshot = false;
  private hitmarkerShieldBreak = false;
  private damageFlashTimer = 0;
  private stormDamageAccum = 0;
  private editPrompt: string | null = null;
  private autoMatNotice: string | null = null;
  private autoMatNoticeTimer = 0;
  private lockerPreviewMode: 'skin' | 'pickaxe' | 'glider' = 'skin';
  private killBannerTimer = 0;
  private killBannerText: string | null = null;
  private killFeed: KillFeedEntry[] = [];
  private killFeedSeq = 1;
  private damageNumbers: (DamageNumberUI & { wx: number; wy: number; wz: number })[] = [];
  private dmgSeq = 1;

  // Building & Harvesting
  private buildMode = false;
  private selectedBuildPiece: BuildPieceType = 'wall';
  private selectedMaterial: MaterialType = 'wood';
  private buildCooldown = 0;
  private buildPreviewInitialized = false;
  private buildPreviewGroup!: THREE.Group;
  private buildPreviewMeshes!: Record<BuildPieceType, THREE.Mesh>;
  private buildPreviewMat!: THREE.MeshBasicMaterial;
  private p2BuildPreviewGroup!: THREE.Group;
  private p2BuildPreviewMeshes!: Record<BuildPieceType, THREE.Mesh>;
  private p2BuildPreviewMat!: THREE.MeshBasicMaterial;
  private p2BuildPreviewInitialized = false;
  private placedStructures: PlacedStructure[] = [];
  private structureSeq = 1;
  private weakPoint = { active: false, x: 0, y: 0, z: 0, targetId: '', timer: 0 };
  private targetDurability: { name: string; hp: number; maxHp: number } | null = null;

  // Match, Bus, Storm, Loot, AI
  private matchTime = 0;
  private eliminations = 0;
  private placement = 1;
  private victory = false;
  private deathBeamTimer = 0;
  private victoryConfettiTimer = 0;
  private eliminatedBy = '';
  private damageDealt = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private headshots = 0;
  private structuresBuilt = 0;
  private chestsOpened = 0;
  private materialsGathered = 0;
  private eliminationDrones: EliminationDroneEntity[] = [];
  private waitingTimer = 0;
  private busGroup!: THREE.Group;
  private busProgress = 0;
  private busStart = new THREE.Vector3(-390, BUS_ALTITUDE, 310);
  private busEnd = new THREE.Vector3(390, BUS_ALTITUDE, -310);
  private isGliding = false;
  private skydiveElapsed = 0;
  private p1OnBus = false;
  private waterSplashTimer = 0;
  private storm!: StormState;
  private stormMesh!: THREE.Mesh;
  private prevStormShrinking = false;
  private supplyDropTimer = 22;
  private supplyDrops: SupplyDropEntity[] = [];
  private llamas: LlamaEntity[] = [];
  private launchPads: LaunchPadEntity[] = [];
  private forages: ForageEntity[] = [];
  private eventBannerText: string | null = null;
  private eventBannerTimer = 0;
  private chests: ChestEntity[] = [];
  private pickups: LootPickup[] = [];
  private pickupSeq = 1;
  private projectileSeq = 1;
  private projectiles: ProjectileEntity[] = [];
  private tracers: TracerBeam[] = [];
  private bots: BotActor[] = [];
  private totalPlayers = 42;
  private botAiBatch = 0;

  // Particle Pool (Zero-GC InstancedMesh)
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private readonly MAX_PARTICLES = 240;

  // Muzzle flash light/mesh
  private muzzleMesh!: THREE.Mesh;
  private muzzleTimer = 0;

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private mouseLeft = false;
  private mouseLeftJustPressed = false;
  private mouseRight = false;
  private pointerLocked = false;
  private touchActive = false;
  private isMobilePort = false;
  private touchInput: TouchInputState = emptyTouchInputState();
  private touchJumpQueued = false;
  private touchCrouchQueued = false;
  private touchFireQueued = false;
  private touchAimToggle = false;
  private touchLookPendingYaw = 0;
  private touchLookPendingPitch = 0;
  private touchAutoShooting = false;
  private renderBudget: MobileRenderBudget = computeMobileRenderBudget('medium', false);
  private mobileFrameTick = 0;
  private onlineReviveTargetId: string | null = null;
  private onlineReviveProgress = 0;
  private onlineReviveSendAccum = 0;
  private onlineRebootHold = 0;
  private screenHitstop = 0;
  private emoteWheelOpen = false;
  private activeEmote: EmoteId | null = null;

  // Shared geometries & materials for dynamic buildings/loot
  private rarityRingGeo = new THREE.RingGeometry(0.32, 0.55, 10);
  private buildMaterials!: Record<MaterialType, THREE.MeshLambertMaterial>;
  private skyMat!: THREE.ShaderMaterial;
  private skyDome!: THREE.Mesh;
  private worldHemi!: THREE.HemisphereLight;
  private worldSun!: THREE.DirectionalLight;
  private snowPoints: THREE.Points | null = null;
  private shockwaveRings: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; maxScale: number }> = [];
  private shockwaveDomes: Array<{ mesh: THREE.Mesh; age: number; maxAge: number; maxScale: number }> = [];
  private vaultDoor: {
    group: THREE.Group;
    doorMesh: THREE.Mesh;
    lampMat: THREE.MeshBasicMaterial;
    x: number;
    y: number;
    z: number;
    rotY: number;
    opened: boolean;
    openAnim: number;
    colliderId: string;
  } | null = null;
  private vaultKeycardDrop: {
    mesh: THREE.Group;
    x: number;
    y: number;
    z: number;
    active: boolean;
    collected: boolean;
  } | null = null;
  private p1HasKeycard = false;
  private p2HasKeycard = false;
  private bossBotId: string | null = null;
  private pointerLockIgnoreUntil = 0;
  private lastPointerLockExitAt = -9999;
  private activeGameMode: GameMode = 'island';
  private activeMapId: IslandMapId = 'classic';
  private vehicles: Array<{
    id: string;
    kind: VehicleKind;
    group: THREE.Group;
    x: number;
    y: number;
    z: number;
    vy: number;
    yaw: number;
    pitch: number;
    roll: number;
    speed: number;
    grounded: boolean;
    boosting: boolean;
    airTime: number;
    flipAccum: number;
    rollAccum: number;
    stuntFlips: number;
    stuntRolls: number;
    lastFlipDir: 'front' | 'back' | null;
    suspensionY: number;
    suspensionVel: number;
    hp: number;
    maxHp: number;
    prevX: number;
    prevY: number;
    prevZ: number;
    prevYaw: number;
    prevPitch: number;
    prevRoll: number;
    prevSpeed: number;
    prevSuspensionY: number;
  }> = [];
  private activeVehicleId: string | null = null;
  private vehicleRamCooldowns = new Map<string, number>();
  private chestHoldTargetId: string | null = null;
  private chestHoldProgress = 0;
  private p2ChestHoldTargetId: string | null = null;
  private p2ChestHoldProgress = 0;
  private arena: BuiltArena | null = null;
  private islandCollidersBackup: WorldCollider[] = [];
  private arenaRespawnP1 = 0;
  private arenaRespawnP2 = 0;
  private arenaRespawnBot = 0;
  private remotePeers = new Map<string, RemotePeer>();
  private netSyncAccum = 0;
  private wallRaycaster = new THREE.Raycaster();
  private wallNdc = new THREE.Vector2();
  private terrainHeightFn = (x: number, z: number): number => this.terrainHeightAt(x, z);
  private lobbyDragActive = false;
  private lobbyDragLastX = 0;
  private lobbyDragYaw = 0;
  private lobbyDragVel = 0;
  private thermalHotMat = new THREE.MeshBasicMaterial({ color: 0xff7b00 });
  private thermalLootMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private thermalSavedMats = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private hitmarkerElim = false;
  private damageDirections: DamageDirectionUI[] = [];
  private damageDirSeq = 0;
  private rebootVans: {
    group: THREE.Group;
    beacon: THREE.Mesh;
    holoCard: THREE.Group;
    dishRing: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    name: string;
  }[] = [];
  private p1RebootCard: { x: number; y: number; z: number; active: boolean } | null = null;
  private p2RebootCard: { x: number; y: number; z: number; active: boolean } | null = null;
  private p1RebootHold = 0;
  private p2RebootHold = 0;
  private rebootsDone = 0;
  private teamBlueScore = 0;
  private teamRedScore = 0;
  private pRespawnTimer = 0;
  private gunGameLevel = 0;
  private spectatingActive = false;
  private spectateIndex = 0;
  private battlePassSummary: { xpAdded: number; tierBefore: number; tierAfter: number; leveledUp: boolean } | null = null;
  private progressionRecordedForMatch = false;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    onHudUpdate: (hud: HUDState) => void,
    onMinimapReady: (canvas: HTMLCanvasElement) => void
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;
    this.onMinimapReady = onMinimapReady;
  }

  private getBotDiffProfile() {
    return BOT_DIFFICULTY_PROFILES[this.settings.botDifficulty ?? 'sweat'];
  }

  private pushDamageDirection(attackerX: number, attackerZ: number): void {
    if (!Number.isFinite(attackerX) || !Number.isFinite(attackerZ)) return;
    const angleRad = computeDamageDirectionAngle(this.px, this.pz, this.pYaw, attackerX, attackerZ);
    this.damageDirections.push({
      id: ++this.damageDirSeq,
      angleRad,
      timer: 0.72,
      maxTimer: 0.72,
    });
    if (this.damageDirections.length > 5) {
      this.damageDirections.shift();
    }
  }

  private spawnRebootVans(): void {
    for (const rv of this.rebootVans) {
      this.worldScene.remove(rv.group);
    }
    this.rebootVans = [];
    if (this.activeGameMode === 'arena_1v1') return;
    const spots = REBOOT_VAN_SPOTS[this.activeMapId] ?? REBOOT_VAN_SPOTS.classic;
    for (const s of spots) {
      const vy = Math.max(WATER_LEVEL + 0.2, groundHeightAt(s.x, s.z, this.activeMapId));
      const { group, beacon, holoCard, dishRing } = createStylizedRebootVanModel();
      group.position.set(s.x, vy, s.z);
      this.worldScene.add(group);
      this.rebootVans.push({ group, beacon, holoCard, dishRing, x: s.x, y: vy, z: s.z, name: s.name });
    }
  }

  private keybind(action: KeybindAction): string {
    return resolveKeybindCode(this.settings.keybinds, action);
  }

  private isP2ScopedNow(): boolean {
    if (!this.twoPlayerMode || !this.p2Alive || this.p2BuildMode) return false;
    const item = this.p2Slots[this.p2ActiveSlot];
    if (!item || item.kind !== 'weapon') return false;
    const aimHeld = this.p2GamepadSnap.connected ? this.p2GamepadSnap.aimHeld : this.keys.has('ShiftRight') && !this.p2Dropping && this.p2Grounded;
    if (!aimHeld) return false;
    return !!WEAPON_DEFS[item.id as WeaponId].scoped;
  }

  private isThermalActive(forP2: boolean): boolean {
    if (this.screen !== 'playing') return false;
    if (forP2) {
      if (!this.isP2ScopedNow()) return false;
      return this.p2Slots[this.p2ActiveSlot]?.id === 'thermal_ar';
    }
    if (!this.isScopedNow()) return false;
    return this.slots[this.activeSlot]?.id === 'thermal_ar';
  }

  private footstepSurfaceAt(x: number, z: number, y = 0): FootstepSurface {
    if (isInWater(x, z, this.activeMapId) && y < WATER_LEVEL + 0.65) return 'water';
    // Check standing atop placed structures (wood/stone/metal)
    for (let i = this.placedStructures.length - 1; i >= 0; i--) {
      const s = this.placedStructures[i];
      if (Math.hypot(s.x - x, s.z - z) < 2.2 && Math.abs(y - s.y) < 1.2) {
        return s.material === 'metal' ? 'metal' : s.material === 'stone' ? 'sand' : 'wood';
      }
    }
    // Check standing atop a vehicle
    for (const v of this.vehicles) {
      if (isActorAtopVehicle(x, y, z, v)) return 'metal';
    }
    if (this.activeGameMode === 'arena_1v1') return 'metal';
    if (this.activeMapId === 'canyon') return 'sand';
    if (this.activeMapId === 'frostbite') return 'sand';
    const g = groundHeightAt(x, z, this.activeMapId);
    if (g < WATER_LEVEL + 1.3) return 'sand';
    return 'grass';
  }

  private clearGrapple(isP2: boolean, grantVault = false): void {
    const g = isP2 ? this.p2Grapple : this.pGrapple;
    if (!g) return;
    this.worldScene.remove(g.line);
    g.line.geometry.dispose();
    (g.line.material as THREE.Material).dispose();
    if (grantVault) {
      if (isP2) {
        this.p2vy = Math.max(this.p2vy, 9.2);
        this.p2FallImmune = true;
      } else {
        this.pvy = Math.max(this.pvy, 9.2);
        this.pFallImmune = true;
      }
    }
    if (isP2) this.p2Grapple = null;
    else this.pGrapple = null;
  }

  private updateGrappleReel(isP2: boolean, dt: number): void {
    const g = isP2 ? this.p2Grapple : this.pGrapple;
    if (!g) return;
    g.elapsed += dt;
    const px = isP2 ? this.p2x : this.px;
    const py = isP2 ? this.p2y : this.py;
    const pz = isP2 ? this.p2z : this.pz;
    const pull = computeGrapplePullVelocity(px, py, pz, g.targetX, g.targetY, g.targetZ, g.isIcy ? 58 : 42);
    if (isP2) {
      this.p2vx = pull.vx;
      this.p2vy = pull.vy;
      this.p2vz = pull.vz;
      this.p2Grounded = false;
      this.p2FallImmune = true;
    } else {
      this.pvx = pull.vx;
      this.pvy = pull.vy;
      this.pvz = pull.vz;
      this.pGrounded = false;
      this.pFallImmune = true;
    }
    // Keep rope geometry tethered tightly from active hand socket to anchor point
    const handRig = isP2 ? this.p2Rig : this.playerRig;
    handRig.handSocket.getWorldPosition(_v1);
    const posAttr = g.line.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (posAttr) {
      posAttr.setXYZ(0, _v1.x, _v1.y, _v1.z);
      posAttr.setXYZ(1, g.targetX, g.targetY, g.targetZ);
      posAttr.needsUpdate = true;
    }
    if (g.isIcy && Math.random() < 0.45) {
      this.spawnParticles(px, py + 0.5, pz, 0xbae6fd, 2);
    }
    if (pull.arrived || g.elapsed > 1.35) {
      const wasIcy = !!g.isIcy;
      this.clearGrapple(isP2, pull.arrived);
      if (wasIcy) {
        if (isP2) this.p2IcySlideTimer = 3.2;
        else this.pIcySlideTimer = 3.2;
      }
      if (pull.arrived) {
        this.spawnParticles(g.targetX, g.targetY, g.targetZ, wasIcy ? 0xbae6fd : 0x38e4ff, wasIcy ? 14 : 8);
      }
    }
  }

  private setThermalSceneMode(enabled: boolean, forP2 = false): void {
    if (!enabled) {
      for (const [mesh, mat] of this.thermalSavedMats.entries()) {
        mesh.material = mat;
      }
      this.thermalSavedMats.clear();
      return;
    }
    if (this.thermalSavedMats.size > 0) return;
    const swapGroup = (group: THREE.Object3D, targetMat: THREE.MeshBasicMaterial) => {
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          if (!this.thermalSavedMats.has(m)) {
            this.thermalSavedMats.set(m, m.material);
            m.material = targetMat;
          }
        }
      });
    };
    for (const bot of this.bots) {
      if (bot.alive && bot.rig.root.visible) swapGroup(bot.rig.root, this.thermalHotMat);
    }
    if (forP2 && this.pAlive && this.playerRig.root.visible) {
      swapGroup(this.playerRig.root, this.thermalHotMat);
    } else if (!forP2 && this.twoPlayerMode && this.p2Alive && this.p2Rig.root.visible) {
      swapGroup(this.p2Rig.root, this.thermalHotMat);
    }
    for (const c of this.chests) {
      if (!c.opened) swapGroup(c.group, this.thermalLootMat);
    }
    for (const ll of this.llamas) {
      if (!ll.opened) swapGroup(ll.group, this.thermalLootMat);
    }
    for (const sd of this.supplyDrops) {
      if (!sd.opened) swapGroup(sd.group, this.thermalLootMat);
    }
  }

  private handleLobbyPointerDown = (e: PointerEvent): void => {
    if (this.screen !== 'title' || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target !== this.renderer.domElement && target.closest('button, a, input, select')) return;
    this.lobbyDragActive = true;
    this.lobbyDragLastX = e.clientX;
    this.lobbyDragVel = 0;
  };

  private handleLobbyPointerMove = (e: PointerEvent): void => {
    if (!this.lobbyDragActive || this.screen !== 'title') return;
    const dx = e.clientX - this.lobbyDragLastX;
    this.lobbyDragLastX = e.clientX;
    const deltaYaw = dx * 0.011;
    this.lobbyDragYaw += deltaYaw;
    this.lobbyDragVel = deltaYaw * 48;
  };

  private handleLobbyPointerUp = (): void => {
    this.lobbyDragActive = false;
  };

  private handleLobbyDblClick = (): void => {
    if (this.screen !== 'title') return;
    this.lobbyDragYaw = 0;
    this.lobbyDragVel = 0;
  };

  public init(autostart: boolean): void {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.className = 'ps1-pixelated';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.style.outline = 'none';
    this.container.appendChild(this.renderer.domElement);

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const playersParam = Number(params?.get('players') ?? '');
    if (this.isMobilePort || this.touchActive) {
      this.splitPlayerCount = 1;
      this.settings.splitPlayerCount = 1;
      this.settings.twoPlayerMode = false;
      this.twoPlayerMode = false;
    } else if (playersParam === 2 || playersParam === 3 || playersParam === 4) {
      this.splitPlayerCount = playersParam;
      this.settings.splitPlayerCount = playersParam;
      this.settings.twoPlayerMode = true;
      this.twoPlayerMode = true;
    } else if (params?.get('splitscreen') === '1') {
      this.splitPlayerCount = 2;
      this.settings.splitPlayerCount = 2;
      this.settings.twoPlayerMode = true;
      this.twoPlayerMode = true;
    } else {
      const savedCount = this.settings.splitPlayerCount ?? (this.settings.twoPlayerMode ? 2 : 1);
      this.splitPlayerCount = savedCount >= 2 ? savedCount : 1;
      this.twoPlayerMode = this.splitPlayerCount >= 2;
    }
    if (params?.get('mode') === '1v1') {
      this.settings.gameMode = 'arena_1v1';
      this.activeGameMode = 'arena_1v1';
    } else {
      this.activeGameMode = this.settings.gameMode === 'arena_1v1' ? 'arena_1v1' : 'island';
    }

    this.textures = createPS1TextureBank();
    this.setupRenderTarget();
    this.setupLobbyScene();
    this.setupWorldScene();
    this.bindInputListeners();
    this.handleResize();

    this.audio.setVolumes(
      this.settings.masterVolume,
      this.settings.musicVolume,
      this.settings.sfxVolume
    );

    netClient.onPeerState = (playerId, displayName, state) => {
      this.handleRemotePeerState(playerId, displayName, state);
    };
    netClient.onPeerFire = (_playerId, payload) => {
      this.handleRemotePeerFire(payload);
    };
    netClient.onPeerHit = (_fromId, fromName, damage, weaponName, isHeadshot) => {
      if (this.isOnlineDuos() && netClient.isTeammate(_fromId)) return;
      if (this.screen === 'playing' || this.screen === 'dropping') {
        this.damagePlayer(damage, fromName, weaponName, isHeadshot);
      }
    };
    netClient.onPeerRevive = (_fromId, fromName, progress, completed) => {
      if (!this.isOnlineDuos() || !this.pAlive || !this.p1Downed) return;
      this.p1ReviveProgress = progress;
      if (completed) {
        this.p1Downed = false;
        this.pHealth = DUO_REVIVE_HEALTH;
        this.p1BleedOut = 0;
        this.p1ReviveProgress = 0;
        this.audio.playReviveComplete();
        this.spawnParticles(this.px, this.py + 1.0, this.pz, 0x4ade80, 14);
        this.showEventBanner(`REVIVED BY ${fromName.toUpperCase()}!`);
        this.emitHudNow();
      }
    };
    netClient.onPeerReboot = (_fromId, fromName, rx, ry, rz) => {
      if (!this.isOnlineDuos() || this.pAlive) return;
      this.cancelEliminationDroneForRig(this.playerRig);
      this.p1RebootCard = null;
      this.pAlive = true;
      this.p1Downed = false;
      this.pHealth = 100;
      this.pShield = 0;
      this.pvx = this.pvy = this.pvz = 0;
      this.px = rx;
      this.py = Math.max(ry, groundHeightAt(rx, rz, this.activeMapId));
      this.pz = rz;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.scale.setScalar(1);
      this.playerRig.root.visible = true;
      this.playerRig.shadowDisc.visible = true;
      this.playerRig.heldWeaponGroup.visible = true;
      this.playerRig.poseInitialized = false;
      animateCharacterRig(this.playerRig, 'idle', 0, 0, true);
      this.audio.playReviveComplete();
      this.spawnBlueTeleportParticles(this.px, this.py + 1.0, this.pz, 18);
      this.showEventBanner(`REBOOTED BY ${fromName.toUpperCase()}!`);
      this.emitHudNow();
    };
    netClient.onPeerBuild = (_playerId, place, material, editState) => {
      this.handleRemotePeerBuild(place, material, editState);
    };
    netClient.onPeerBuildEdit = (_playerId, key, editState) => {
      this.applyRemoteBuildEdit(key, editState);
    };
    netClient.onPeerBuildDestroy = (_playerId, key) => {
      this.applyRemoteBuildDestroy(key);
    };
    netClient.onBuildsSnapshot = (builds) => {
      this.applyRemoteBuildsSnapshot(builds);
    };
    netClient.onBuildsReset = () => {
      this.resetArenaBuilds(true);
    };
    netClient.onPeerKill = (killerName, victimName, weaponName) => {
      this.pushKillFeed(killerName, victimName, weaponName, false);
    };
    netClient.onPeerLeft = (playerId) => {
      const peer = this.remotePeers.get(playerId);
      if (peer) {
        this.worldScene.remove(peer.rig.root);
        this.worldScene.remove(peer.labelSprite);
        peer.labelSprite.material.map?.dispose();
        peer.labelSprite.material.dispose();
        this.remotePeers.delete(playerId);
      }
    };

    const testState = params ? params.get('teststate') : null;
    if (testState === 'victory' || testState === 'death') {
      this.startMatchDirectForPlayable();
      this.matchTime = 274;
      this.eliminations = testState === 'victory' ? 8 : 3;
      this.damageDealt = testState === 'victory' ? 1140 : 425;
      this.shotsFired = 64;
      this.shotsHit = 29;
      this.headshots = 5;
      this.chestsOpened = 7;
      this.structuresBuilt = 14;
      this.materialsGathered = 390;
      if (testState === 'victory') {
        for (const b of this.bots) {
          b.alive = false;
          b.rig.root.visible = false;
        }
        this.finishMatch(true, 1);
      } else {
        this.pHealth = 1;
        this.pShield = 0;
        this.damagePlayer(999, 'OmegaOverlord', 'Assault Rifle', false);
      }
    } else if (autostart) {
      this.startMatchDirectForPlayable();
    } else {
      this.enterTitle();
    }

    this.lastTime = performance.now();
    this.loop();
  }

  private setupRenderTarget(): void {
    this.renderBudget = computeMobileRenderBudget(this.settings.quality, this.isMobilePort);
    const aspect = this.getViewportAspect();
    const h = this.renderBudget.height;
    const w = Math.max(this.renderBudget.width, Math.round(h * aspect));
    setPs1ShaderSettings(this.settings.ps1Jitter, w, h);

    if (this.renderTarget) this.renderTarget.dispose();
    this.renderTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });

    if (!this.quadScene) {
      this.quadScene = new THREE.Scene();
      this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.quadMat = new THREE.ShaderMaterial({
        toneMapped: false,
        uniforms: {
          uTex: { value: this.renderTarget.texture },
          uSplitActive: { value: 0.0 },
          uThermalP1: { value: 0.0 },
          uThermalP2: { value: 0.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          uniform float uSplitActive;
          uniform float uThermalP1;
          uniform float uThermalP2;
          varying vec2 vUv;
          void main() {
            vec4 col = texture2D(uTex, vUv);
            float isRight = step(0.5, vUv.x);
            float thermal = mix(uThermalP1, uThermalP2, isRight * uSplitActive);
            if (thermal > 0.5) {
              float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
              float heat = smoothstep(0.18, 0.45, col.r - col.b);
              vec3 coldCol = mix(vec3(0.02, 0.06, 0.24), vec3(0.08, 0.38, 0.62), lum);
              vec3 hotCol = mix(vec3(1.0, 0.42, 0.02), vec3(1.0, 0.96, 0.55), clamp(col.g * 1.1, 0.0, 1.0));
              gl_FragColor = vec4(mix(coldCol, hotCol, heat), 1.0);
            } else {
              gl_FragColor = col;
              #include <colorspace_fragment>
            }
          }
        `,
      });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.quadMat);
      this.quadScene.add(quad);
    } else {
      this.quadMat.uniforms.uTex.value = this.renderTarget.texture;
      this.quadMat.needsUpdate = true;
    }
  }

  private getViewportAspect(): number {
    if (this.settings.aspect43) return 4 / 3;
    const rect = this.container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return rect.width / rect.height;
    return 16 / 9;
  }

  private setupLobbyScene(): void {
    this.lobbyScene = new THREE.Scene();
    this.lobbyScene.background = new THREE.Color(0x092452);

    this.lobbyCam = new THREE.PerspectiveCamera(44, this.getViewportAspect(), 0.1, 60);
    this.lobbyCam.position.set(0.05, 1.65, 6.2);
    this.lobbyCam.lookAt(0.05, 1.0, -0.25);

    const hemi = new THREE.HemisphereLight(0xa3c9ff, 0x3b3834, 1.15);
    const key = new THREE.DirectionalLight(0xfff1dc, 1.25);
    key.position.set(3, 6, 4);
    this.lobbyScene.add(hemi, key);

    // Dark blue triangulated backdrop wall
    const bgPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 13),
      new THREE.MeshBasicMaterial({ map: this.textures.lobbyGrid })
    );
    bgPlane.position.set(0, 3.8, -5.8);
    this.lobbyScene.add(bgPlane);

    // Concrete lobby floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 15),
      new THREE.MeshLambertMaterial({ map: this.textures.concrete })
    );
    floor.rotation.x = -Math.PI / 2;
    this.lobbyScene.add(floor);

    // 4-slot Fortnite Squad V-formation pedestals (P1 Host, P2, P3 Trios, P4 Squads)
    const padCoords: [number, number][] = [
      [-0.78, 0.2],   // Slot 0: P1 / Host (front-left)
      [0.86, -0.05],  // Slot 1: P2 (front-right)
      [-2.35, -0.78], // Slot 2: P3 (Trios back-left)
      [2.42, -0.96],  // Slot 3: P4 (Squads back-right)
    ];

    this.lobbySlotRigs = [];
    this.lobbySlotSilhouettes = [];
    this.lobbySlotPadInners = [];
    this.lobbySlotAuras = [];
    this.lobbySlotSkins = [
      this.settings.selectedSkin,
      this.settings.p2Skin ?? 'jonesy',
      'ramirez',
      'ramirez',
    ];

    for (let i = 0; i < 4; i++) {
      const [px, pz] = padCoords[i];
      const padOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 0.96, 0.14, 8),
        new THREE.MeshLambertMaterial({ color: i < 2 ? 0xb5bcc7 : 0x8d949e, flatShading: true })
      );
      padOuter.position.set(px, 0.07, pz);
      this.lobbyScene.add(padOuter);

      const padInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.69, 0.69, 0.16, 8),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0x38e4ff : 0x2c323b })
      );
      padInner.position.set(px, 0.075, pz);
      this.lobbyScene.add(padInner);
      this.lobbySlotPadInners.push(padInner);

      const aura = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 0.76, 0.68, 8, 1, true),
        new THREE.MeshBasicMaterial({
          map: this.textures.lobbyAura,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      aura.position.set(px, 0.46, pz);
      aura.visible = i === 0;
      this.lobbyScene.add(aura);
      this.lobbySlotAuras.push(aura);

      const rig = createCharacterRig(this.lobbySlotSkins[i], this.textures);
      rig.root.position.set(px, 0.15, pz);
      rig.shadowDisc.visible = false;
      rig.updateGlider(this.settings.selectedGlider ?? 'default');
      rig.root.visible = i === 0;
      this.lobbyScene.add(rig.root);
      this.lobbySlotRigs.push(rig);

      const sil = createCharacterRig('ramirez', this.textures);
      sil.root.position.set(px, 0.15, pz);
      sil.shadowDisc.visible = false;
      sil.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: 0x05070b });
        }
      });
      sil.root.visible = i !== 0;
      this.lobbyScene.add(sil.root);
      this.lobbySlotSilhouettes.push(sil);
    }

    // Legacy aliases pointing at slot 0 & slot 1
    this.lobbyRig = this.lobbySlotRigs[0];
    this.lobbyP2Rig = this.lobbySlotRigs[1];
    this.lobbyP2Silhouette = this.lobbySlotSilhouettes[1];
    this.lobbyPad2Inner = this.lobbySlotPadInners[1];
    this.refreshLobbySquadVisuals();
    this.refreshLobbyHeldItem();
  }

  private setupWorldScene(): void {
    this.worldScene = new THREE.Scene();
    this.worldScene.background = new THREE.Color(0xc28f7b);

    this.worldCam = new THREE.PerspectiveCamera(68, this.getViewportAspect(), 0.25, 2200);
    this.p2Cam = new THREE.PerspectiveCamera(68, this.getViewportAspect() * 0.5, 0.25, 2200);

    // Crisp directional lighting rig tuned per island atmosphere
    this.worldHemi = new THREE.HemisphereLight(0xa3b9db, 0x6b5c48, 1.08);
    this.worldSun = new THREE.DirectionalLight(0xffdfb8, 1.32);
    this.worldSun.position.set(85, 118, -72);
    this.worldScene.add(this.worldHemi, this.worldSun);

    // Gradient Sunset-to-Blue Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x5274a3) },
        uMidColor: { value: new THREE.Color(0xb68a80) },
        uHorizonColor: { value: new THREE.Color(0xdca06f) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        varying vec3 vLocalPos;
        void main() {
          float h = clamp(vLocalPos.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.22, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 16, 12), this.skyMat);
    this.worldScene.add(this.skyDome);

    // Blocky PS1 Clouds scattered high over the 1000m island
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf4e4da, transparent: true, opacity: 0.7 });
    const classicCloudsGroup = new THREE.Group();
    classicCloudsGroup.name = 'classic_clouds';
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const dist = 340 + (i % 3) * 195;
      const cloud = new THREE.Mesh(new THREE.BoxGeometry(52 + (i % 4) * 16, 5.2, 22), cloudMat);
      cloud.position.set(Math.cos(ang) * dist, 205 + (i % 3) * 32, Math.sin(ang) * dist);
      cloud.rotation.y = ang;
      classicCloudsGroup.add(cloud);
    }
    this.worldScene.add(classicCloudsGroup);

    // Build Battle Royale Island (randomly Classic or Canyon unless ?map= is specified)
    this.activeMapId = this.pickMatchMapId();
    this.builtWorld = buildBattleRoyaleWorld(this.textures, this.activeMapId);
    this.worldScene.add(this.builtWorld.group);
    this.onMinimapReady(this.builtWorld.minimapCanvas);
    this.applyIslandAtmosphere(this.activeMapId);

    // Player 1 & Player 2 Rigs
    this.playerRig = createCharacterRig(this.settings.selectedSkin, this.textures);
    this.worldScene.add(this.playerRig.root);

    this.p2Rig = createCharacterRig(this.settings.p2Skin ?? 'jonesy', this.textures);
    this.p2Rig.root.visible = false;
    this.worldScene.add(this.p2Rig.root);

    // Extra split-screen players (P3 & P4 — controller-driven!)
    this.extraPlayers = [];
    for (const slotNum of [3, 4] as const) {
      const skinId: SkinId =
        slotNum === 3
          ? (this.settings.p3Skin ?? 'brite_bomber')
          : (this.settings.p4Skin ?? 'drift');
      const rig = createCharacterRig(skinId, this.textures);
      rig.root.visible = false;
      this.worldScene.add(rig.root);
      const cam = new THREE.PerspectiveCamera(68, this.getViewportAspect() * 0.5, 0.25, 2200);
      const previewMat = new THREE.MeshBasicMaterial({
        color: slotNum === 3 ? 0x4ade80 : 0xf472b6,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const previewGroup = new THREE.Group();
      previewGroup.visible = false;
      const wM = new THREE.Mesh(new THREE.BoxGeometry(BUILD_GRID_SIZE, BUILD_WALL_HEIGHT, 0.25), previewMat);
      wM.position.y = BUILD_WALL_HEIGHT / 2;
      const fM = new THREE.Mesh(new THREE.BoxGeometry(BUILD_GRID_SIZE, 0.25, BUILD_GRID_SIZE), previewMat);
      fM.position.y = 0.12;
      const rM = new THREE.Mesh(new THREE.BoxGeometry(BUILD_GRID_SIZE, 0.25, Math.hypot(BUILD_GRID_SIZE, BUILD_WALL_HEIGHT)), previewMat);
      rM.position.y = BUILD_WALL_HEIGHT / 2;
      rM.rotation.x = Math.atan2(BUILD_WALL_HEIGHT, BUILD_GRID_SIZE);
      const rfM = new THREE.Mesh(new THREE.ConeGeometry(BUILD_GRID_SIZE * 0.7, 1.8, 4), previewMat);
      rfM.rotation.y = Math.PI / 4;
      rfM.position.y = 0.9;
      previewGroup.add(wM, fM, rM, rfM);
      this.worldScene.add(previewGroup);
      this.extraPlayers.push({
        slotNum,
        rig,
        cam,
        buildPreviewGroup: previewGroup,
        buildPreviewMat: previewMat,
        buildPreviewMeshes: { wall: wM, floor: fM, ramp: rM, roof: rfM },
        x: slotNum === 3 ? -8 : 8,
        y: 3,
        z: 34,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        pitch: 0.08,
        grounded: true,
        coyote: 0,
        jumpBuffer: 0,
        crouchToggled: false,
        health: 100,
        maxHealth: 100,
        shield: 0,
        maxShield: 100,
        alive: false,
        downed: false,
        bleedOut: 0,
        reviveProgress: 0,
        onBus: false,
        dropping: false,
        isGliding: false,
        skydiveElapsed: 0,
        animState: 'idle',
        landTimer: 0,
        hitFlashTimer: 0,
        shootTimer: 0,
        boogieTimer: 0,
        recoilPitch: 0,
        recoilYaw: 0,
        cameraDist: 3.75,
        currentFov: 68,
        slots: [{ uid: `p${slotNum}_pickaxe`, kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 }, null, null, null, null, null],
        activeSlot: 0,
        ammo: { light: 36, medium: 30, shells: 10, heavy: 6, rockets: 2 },
        materials: { wood: 90, stone: 30, metal: 20 },
        fireCooldown: 0,
        isReloading: false,
        reloadTimer: 0,
        reloadTotal: 1,
        isUsingConsumable: false,
        consumableTimer: 0,
        consumableTotal: 1,
        buildMode: false,
        selectedBuildPiece: 'wall',
        selectedMaterial: 'wood',
        buildCooldown: 0,
        eliminations: 0,
        hitmarkerTimer: 0,
        hitmarkerHeadshot: false,
        damageFlashTimer: 0,
        stormDamageAccum: 0,
        respawnTimer: 0,
        activeEmote: null,
        emoteIndex: 0,
        gamepadSnap: emptyGamepadSnapshot(),
      });
    }

    // Battle Bus
    this.busGroup = createBattleBusModel();
    this.busGroup.visible = false;
    this.worldScene.add(this.busGroup);

    // Translucent Purple Low-Poly Polygonal Storm Dome (clean faceted polygons + crisp glowing edge lines)
    const stormGeo = new THREE.SphereGeometry(1, 20, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const stormMat = new THREE.MeshBasicMaterial({
      color: 0x8b44c9,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.stormMesh = new THREE.Mesh(stormGeo, stormMat);
    const domeEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(stormGeo),
      new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.36 })
    );
    this.stormMesh.add(domeEdges);
    this.stormMesh.position.y = -12;
    this.worldScene.add(this.stormMesh);

    // Building Materials & Preview Blueprint
    this.buildMaterials = {
      wood: applyPs1MaterialEffect(new THREE.MeshLambertMaterial({ map: this.textures.woodPlank, flatShading: true })),
      stone: applyPs1MaterialEffect(new THREE.MeshLambertMaterial({ map: this.textures.stone, flatShading: true })),
      metal: applyPs1MaterialEffect(new THREE.MeshLambertMaterial({ map: this.textures.metal, flatShading: true })),
    };

    this.buildPreviewMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.buildPreviewGroup = new THREE.Group();
    this.buildPreviewGroup.visible = false;
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(BUILD_GRID_SIZE, BUILD_WALL_HEIGHT, 0.25), this.buildPreviewMat);
    wallMesh.position.y = BUILD_WALL_HEIGHT / 2;
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(BUILD_GRID_SIZE, 0.25, BUILD_GRID_SIZE), this.buildPreviewMat);
    floorMesh.position.y = 0.12;
    const rampGeo = new THREE.BoxGeometry(BUILD_GRID_SIZE, 0.25, Math.hypot(BUILD_GRID_SIZE, BUILD_WALL_HEIGHT));
    const rampMesh = new THREE.Mesh(rampGeo, this.buildPreviewMat);
    rampMesh.position.y = BUILD_WALL_HEIGHT / 2;
    rampMesh.rotation.x = Math.atan2(BUILD_WALL_HEIGHT, BUILD_GRID_SIZE);
    const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(BUILD_GRID_SIZE * 0.7, 1.8, 4), this.buildPreviewMat);
    roofMesh.rotation.y = Math.PI / 4;
    roofMesh.position.y = 0.9;

    this.buildPreviewMeshes = { wall: wallMesh, floor: floorMesh, ramp: rampMesh, roof: roofMesh };
    this.buildPreviewGroup.add(wallMesh, floorMesh, rampMesh, roofMesh);
    this.worldScene.add(this.buildPreviewGroup);

    // P2 Split-Screen Translucent Ghost Build Preview
    this.p2BuildPreviewMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.p2BuildPreviewGroup = new THREE.Group();
    this.p2BuildPreviewGroup.visible = false;
    const p2Wall = new THREE.Mesh(wallMesh.geometry, this.p2BuildPreviewMat);
    p2Wall.position.copy(wallMesh.position);
    const p2Floor = new THREE.Mesh(floorMesh.geometry, this.p2BuildPreviewMat);
    p2Floor.position.copy(floorMesh.position);
    const p2Ramp = new THREE.Mesh(rampGeo, this.p2BuildPreviewMat);
    p2Ramp.position.copy(rampMesh.position);
    p2Ramp.rotation.copy(rampMesh.rotation);
    const p2Roof = new THREE.Mesh(roofMesh.geometry, this.p2BuildPreviewMat);
    p2Roof.position.copy(roofMesh.position);
    p2Roof.rotation.copy(roofMesh.rotation);
    this.p2BuildPreviewMeshes = { wall: p2Wall, floor: p2Floor, ramp: p2Ramp, roof: p2Roof };
    this.p2BuildPreviewGroup.add(p2Wall, p2Floor, p2Ramp, p2Roof);
    this.worldScene.add(this.p2BuildPreviewGroup);

    // Pooled InstancedMesh Particles (Zero-GC!)
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.worldScene.add(this.particleMesh);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 14,
        age: 0,
        life: 0.4,
        color: new THREE.Color(0xffffff),
        scale: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }

    // Muzzle flash sprite-like octahedron
    this.muzzleMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    this.muzzleMesh.visible = false;
    this.worldScene.add(this.muzzleMesh);

    this.applyQualityFog();
  }

  private applyQualityFog(): void {
    this.renderBudget = computeMobileRenderBudget(this.settings.quality, this.isMobilePort);
    const drawDist = this.renderBudget.drawDist;
    const camFar = this.renderBudget.cameraFar;
    this.worldScene.fog = new THREE.Fog(0xc4927e, drawDist * 0.62, drawDist);
    this.worldCam.far = camFar;
    this.worldCam.updateProjectionMatrix();
    if (this.p2Cam) {
      this.p2Cam.far = camFar;
      this.p2Cam.updateProjectionMatrix();
    }
    for (const ep of this.extraPlayers) {
      ep.cam.far = camFar;
      ep.cam.updateProjectionMatrix();
    }
    if (this.snowPoints && this.activeMapId === 'frostbite') {
      this.snowPoints.visible = this.renderBudget.snowFlakesEnabled;
    }
  }

  private isOnlineDuos(): boolean {
    return netClient.getSnapshot().currentRoom?.mode === 'island_duos' && this.activeGameMode !== 'arena_1v1';
  }

  private getOnlineDuoPartner(): RemotePeer | null {
    if (!this.isOnlineDuos()) return null;
    const myTeam = netClient.getMyTeamId();
    for (const peer of this.remotePeers.values()) {
      if (isFriendlyOnlineTarget('island_duos', myTeam, peer.teamId) || netClient.isTeammate(peer.id)) {
        return peer;
      }
    }
    return null;
  }

  private getEffectiveSplitCount(): 1 | 2 | 3 | 4 {
    if (this.isMobilePort || this.touchActive) return 1;
    if (!this.twoPlayerMode) return 1;
    return this.splitPlayerCount >= 2 ? this.splitPlayerCount : 2;
  }

  private isAllLocalOnBus(): boolean {
    if (this.screen !== 'bus') return false;
    const count = this.getEffectiveSplitCount();
    if (!this.p1OnBus) return false;
    if (count >= 2 && !this.p2OnBus) return false;
    for (const ep of this.extraPlayers) {
      if (ep.slotNum <= count && !ep.onBus) return false;
    }
    return true;
  }

  private updateCameraAspects(): void {
    const aspect = this.getViewportAspect();
    const count = this.getEffectiveSplitCount();
    const isSplit =
      count >= 2 &&
      this.screen !== 'title' &&
      this.screen !== 'gameover' &&
      !this.isAllLocalOnBus();
    this.lobbyCam.aspect = aspect;
    this.lobbyCam.updateProjectionMatrix();
    // 2P: half width full height -> aspect * 0.5
    // 3P: P1 & P2 top-left/top-right (aspect unchanged!), P3 bottom full-width (aspect * 2)
    // 4P: 2x2 grid (aspect unchanged!)
    this.worldCam.aspect = !isSplit ? aspect : count === 2 ? aspect * 0.5 : aspect;
    this.worldCam.updateProjectionMatrix();
    if (this.p2Cam) {
      this.p2Cam.aspect = count === 2 ? aspect * 0.5 : aspect;
      this.p2Cam.updateProjectionMatrix();
    }
    for (const ep of this.extraPlayers) {
      ep.cam.aspect = count === 3 && ep.slotNum === 3 ? aspect * 2 : aspect;
      ep.cam.updateProjectionMatrix();
    }
  }

  public updateSettings(next: GameSettings): void {
    const qualityChanged =
      next.quality !== this.settings.quality ||
      next.aspect43 !== this.settings.aspect43 ||
      next.ps1Jitter !== this.settings.ps1Jitter;
    const skinChanged = next.selectedSkin !== this.settings.selectedSkin;
    const p2SkinChanged = next.p2Skin !== this.settings.p2Skin;
    const p3SkinChanged = next.p3Skin !== this.settings.p3Skin;
    const p4SkinChanged = next.p4Skin !== this.settings.p4Skin;
    const pickaxeChanged = next.selectedPickaxe !== this.settings.selectedPickaxe;
    const gliderChanged = next.selectedGlider !== this.settings.selectedGlider;
    const rawSplitCount: 1 | 2 | 3 | 4 =
      next.splitPlayerCount ?? (next.twoPlayerMode ? 2 : 1);
    const nextSplitCount: 1 | 2 | 3 | 4 = this.isMobilePort || this.touchActive ? 1 : rawSplitCount;
    const prevSplitCount: 1 | 2 | 3 | 4 =
      this.settings.splitPlayerCount ?? (this.settings.twoPlayerMode ? 2 : 1);
    const twoPChanged = nextSplitCount !== prevSplitCount || (nextSplitCount >= 2) !== !!this.settings.twoPlayerMode;

    this.settings = { ...next, splitPlayerCount: nextSplitCount, twoPlayerMode: nextSplitCount >= 2 };
    if (this.screen === 'title' || this.isMobilePort || this.touchActive) {
      this.splitPlayerCount = nextSplitCount;
      this.twoPlayerMode = nextSplitCount >= 2;
    }
    this.audio.setVolumes(next.masterVolume, next.musicVolume, next.sfxVolume);
    if (qualityChanged) {
      this.setupRenderTarget();
      this.applyQualityFog();
      this.handleResize();
    }
    if (skinChanged) {
      this.playerRig.updateSkin(next.selectedSkin);
    }
    if (gliderChanged) {
      const gs = next.selectedGlider ?? 'default';
      this.playerRig.updateGlider(gs);
    }
    if (p2SkinChanged && next.p2Skin) {
      this.p2Rig.updateSkin(next.p2Skin);
    }
    if (p3SkinChanged && next.p3Skin) {
      const ep3 = this.extraPlayers.find((p) => p.slotNum === 3);
      ep3?.rig.updateSkin(next.p3Skin);
    }
    if (p4SkinChanged && next.p4Skin) {
      const ep4 = this.extraPlayers.find((p) => p.slotNum === 4);
      ep4?.rig.updateSkin(next.p4Skin);
    }
    if (skinChanged || gliderChanged || twoPChanged || p2SkinChanged || p3SkinChanged || p4SkinChanged) {
      this.refreshLobbySquadVisuals();
    }
    if (pickaxeChanged) {
      this.refreshLobbyHeldItem();
      this.refreshHeldWeaponMesh();
    }
    if (this.screen === 'title' && (skinChanged || pickaxeChanged || gliderChanged || p2SkinChanged || p3SkinChanged || p4SkinChanged || twoPChanged)) {
      this.update(0.016);
      this.renderFrame();
    }
  }

  public setLobbyPartyState(params: {
    myPlayerId: string;
    myDisplayName: string;
    hostId: string | null;
    members: { playerId: string; displayName: string; skinId: string }[];
  }): void {
    this.lobbyMyPlayerId = params.myPlayerId;
    this.lobbyMyDisplayName = params.myDisplayName || 'You';
    this.lobbyPartyHostId = params.hostId;
    this.lobbyPartyMembers = params.members;
    this.refreshLobbySquadVisuals();
  }

  private getActiveLobbySlots(): LobbySquadSlot[] {
    const splitCount =
      this.isMobilePort || this.touchActive
        ? 1
        : (this.settings.splitPlayerCount ?? (this.settings.twoPlayerMode ? 2 : 1));
    return computeLobbySquadSlots({
      myPlayerId: this.lobbyMyPlayerId,
      myDisplayName: this.lobbyMyDisplayName,
      mySkinId: this.settings.selectedSkin,
      hostId: this.lobbyPartyHostId,
      roomMembers: this.lobbyPartyMembers,
      twoPlayerMode: splitCount >= 2,
      splitPlayerCount: splitCount,
      p2SkinId: this.settings.p2Skin ?? 'jonesy',
      p3SkinId: this.settings.p3Skin ?? 'brite_bomber',
      p4SkinId: this.settings.p4Skin ?? 'drift',
    });
  }

  private refreshLobbySquadVisuals(): void {
    if (this.lobbySlotRigs.length < 4) return;
    const slots = this.getActiveLobbySlots();
    const gliderId = this.settings.selectedGlider ?? 'default';
    let localIdx = 0;

    for (let i = 0; i < 4; i++) {
      const slot = slots[i];
      const rig = this.lobbySlotRigs[i];
      const sil = this.lobbySlotSilhouettes[i];
      const padInner = this.lobbySlotPadInners[i];
      const aura = this.lobbySlotAuras[i];

      rig.root.visible = slot.occupied;
      sil.root.visible = !slot.occupied;
      aura.visible = slot.occupied;
      (padInner.material as THREE.MeshBasicMaterial).color.setHex(
        slot.isLocalPlayer ? 0x38e4ff : slot.occupied ? 0x4ade80 : 0x2c323b
      );
      if (!slot.occupied) {
        rig.glider.visible = false;
        rig.heldWeaponGroup.visible = false;
        continue;
      }

      const validSkin: SkinId = SKINS.some((s) => s.id === slot.skinId)
        ? (slot.skinId as SkinId)
        : 'ramirez';
      if (this.lobbySlotSkins[i] !== validSkin) {
        this.lobbySlotSkins[i] = validSkin;
        rig.updateSkin(validSkin);
      }
      if (slot.isLocalPlayer) {
        localIdx = i;
        rig.updateGlider(gliderId);
      } else {
        rig.glider.visible = false;
        rig.heldWeaponGroup.visible = false;
      }
    }

    if (this.lobbyLocalSlotIndex !== localIdx) {
      this.lobbyLocalSlotIndex = localIdx;
      this.lobbyRig = this.lobbySlotRigs[localIdx];
      this.refreshLobbyHeldItem();
    } else {
      this.lobbyRig = this.lobbySlotRigs[localIdx];
    }
  }

  public switchIslandMap(mapId: IslandMapId): void {
    if (this.activeMapId === mapId && this.builtWorld) return;
    this.activeMapId = mapId;
    if (this.builtWorld) {
      this.worldScene.remove(this.builtWorld.group);
      this.builtWorld.dispose();
    }
    this.builtWorld = buildBattleRoyaleWorld(this.textures, mapId);
    this.islandCollidersBackup = [...this.builtWorld.colliders];
    this.worldScene.add(this.builtWorld.group);
    if (this.activeGameMode === 'island') {
      this.onMinimapReady(this.builtWorld.minimapCanvas);
    } else {
      this.builtWorld.group.visible = false;
      this.builtWorld.colliders = this.arena ? [...this.arena.colliders] : [];
    }
    this.applyIslandAtmosphere(mapId);
  }

  private applyIslandAtmosphere(mapId: IslandMapId): void {
    if (!this.worldScene || !this.skyMat || !this.worldHemi || !this.worldSun) return;
    const classicClouds = this.worldScene.getObjectByName('classic_clouds');
    if (classicClouds) classicClouds.visible = mapId !== 'frostbite';
    if (mapId === 'frostbite') {
      this.worldScene.background = new THREE.Color(0x6ec0f5);
      this.skyMat.uniforms.uTopColor.value.setHex(0x1e6ec7);
      this.skyMat.uniforms.uMidColor.value.setHex(0x5ab0ee);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0xe6f4ff);
      this.worldHemi.color.setHex(0xf0f8ff);
      this.worldHemi.groundColor.setHex(0x88b4da);
      this.worldHemi.intensity = 1.55;
      this.worldSun.color.setHex(0xfffdf5);
      this.worldSun.intensity = 1.68;
      this.worldSun.position.set(110, 145, 95);
      if (!this.snowPoints) {
        const count = 320;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          pos[i * 3] = (Math.random() - 0.5) * 140;
          pos[i * 3 + 1] = Math.random() * 65;
          pos[i * 3 + 2] = (Math.random() - 0.5) * 140;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({
          color: 0xffffff,
          size: 0.36,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        this.snowPoints = new THREE.Points(geo, mat);
        this.worldScene.add(this.snowPoints);
      }
      this.snowPoints.visible = true;
    } else if (mapId === 'canyon') {
      this.worldScene.background = new THREE.Color(0xe6b98b);
      this.skyMat.uniforms.uTopColor.value.setHex(0x3a6fa8);
      this.skyMat.uniforms.uMidColor.value.setHex(0xd29d7c);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0xf2c68f);
      this.worldHemi.color.setHex(0xffe7c4);
      this.worldHemi.groundColor.setHex(0x8c5a3c);
      this.worldHemi.intensity = 1.25;
      this.worldSun.color.setHex(0xffe4b8);
      this.worldSun.intensity = 1.5;
      this.worldSun.position.set(85, 118, 70);
      if (this.snowPoints) this.snowPoints.visible = false;
    } else {
      this.worldScene.background = new THREE.Color(0xc28f7b);
      this.skyMat.uniforms.uTopColor.value.setHex(0x4a72ad);
      this.skyMat.uniforms.uMidColor.value.setHex(0xb68a80);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0xdca06f);
      this.worldHemi.color.setHex(0xa3c2eb);
      this.worldHemi.groundColor.setHex(0x6b5c48);
      this.worldHemi.intensity = 1.1;
      this.worldSun.color.setHex(0xffdfb8);
      this.worldSun.intensity = 1.32;
      this.worldSun.position.set(85, 118, -72);
      if (this.snowPoints) this.snowPoints.visible = false;
    }
  }

  public setLobbyPreviewMode(mode: 'skin' | 'pickaxe' | 'glider' | 'pose'): void {
    this.lockerPreviewMode = mode === 'pose' ? 'skin' : mode;
    this.refreshLobbyHeldItem();
  }

  private refreshLobbyHeldItem(): void {
    if (!this.lobbyRig) return;
    for (const rig of this.lobbySlotRigs) {
      while (rig.heldWeaponGroup.children.length > 0) {
        rig.heldWeaponGroup.remove(rig.heldWeaponGroup.children[0]);
      }
      rig.heldWeaponGroup.visible = false;
    }
    if (this.lockerPreviewMode === 'pickaxe') {
      this.lobbyRig.heldWeaponGroup.add(
        createWeaponModel('pickaxe', 'common', this.settings.selectedPickaxe ?? 'default')
      );
      this.lobbyRig.heldWeaponGroup.visible = true;
    }
  }

  public enterTitle(): void {
    this.stopEmote();
    this.stopP2Emote();
    this.emoteWheelOpen = false;
    this.lockerPreviewMode = 'skin';
    this.refreshLobbyHeldItem();
    this.screen = 'title';
    document.body.dataset.state = 'title';
    if (this.pointerLocked) this.lastPointerLockExitAt = performance.now();
    document.exitPointerLock?.();
    this.pointerLocked = false;
    this.touchInput = emptyTouchInputState();
    this.touchJumpQueued = false;
    this.touchCrouchQueued = false;
    this.touchFireQueued = false;
    this.touchAimToggle = false;
    this.touchLookPendingYaw = 0;
    this.touchLookPendingPitch = 0;
    this.touchAutoShooting = false;
    this.audio.setMusic('menu');
    netClient.updateProfile({ status: 'lobby' });
    this.emitHudNow();
  }

  public toggleEmoteWheel(force?: boolean): void {
    if (this.screen !== 'title' && this.screen !== 'playing' && this.screen !== 'waiting') return;
    const next = force !== undefined ? force : !this.emoteWheelOpen;
    this.emoteWheelOpen = next;
    this.audio.unlock();
    this.audio.playMenuClick();
    if (next) {
      if (this.pointerLocked) this.lastPointerLockExitAt = performance.now();
      document.exitPointerLock?.();
      this.pointerLocked = false;
      this.mouseLeft = false;
      this.mouseRight = false;
    }
    this.emitHudNow();
  }

  public triggerEmote(emoteId: EmoteId): void {
    const def = EMOTES.find((e) => e.id === emoteId);
    if (!def) return;
    this.audio.unlock();
    this.emoteWheelOpen = false;
    this.buildMode = false;
    this.buildPreviewGroup.visible = false;
    this.isReloading = false;
    this.isUsingConsumable = false;
    this.activeEmote = emoteId;
    document.body.dataset.emote = emoteId;
    this.audio.startEmoteMusic(emoteId, def.bpm);
    this.playerRig.heldWeaponGroup.visible = false;
    this.lobbyRig.heldWeaponGroup.visible = false;
    this.emitHudNow();
  }

  public stopEmote(): void {
    if (this.activeEmote) {
      this.activeEmote = null;
      delete document.body.dataset.emote;
      this.audio.stopEmoteMusic();
      this.playerRig.heldWeaponGroup.visible = true;
      this.lobbyRig.heldWeaponGroup.visible = true;
      this.emitHudNow();
    }
  }

  public triggerP2NextEmote(): void {
    if (!this.twoPlayerMode || !this.p2Alive || this.p2OnBus || this.p2Dropping || this.p2BoogieTimer > 0) return;
    const def = EMOTES[this.p2EmoteIndex % EMOTES.length];
    this.p2EmoteIndex = (this.p2EmoteIndex + 1) % EMOTES.length;
    this.audio.unlock();
    this.p2BuildMode = false;
    this.p2IsReloading = false;
    this.p2IsUsingConsumable = false;
    this.p2ActiveEmote = def.id;
    this.audio.startEmoteMusic(def.id, def.bpm);
    this.p2Rig.heldWeaponGroup.visible = false;
    this.emitHudNow();
  }

  public stopP2Emote(): void {
    if (this.p2ActiveEmote) {
      this.p2ActiveEmote = null;
      if (!this.activeEmote) {
        this.audio.stopEmoteMusic();
      }
      this.p2Rig.heldWeaponGroup.visible = true;
      this.emitHudNow();
    }
  }

  private cycleP2Slot(dir: -1 | 1): void {
    this.stopP2Emote();
    this.p2BuildMode = false;
    this.p2IsReloading = false;
    this.p2IsUsingConsumable = false;
    this.p2FireCooldown = 0;
    for (let step = 1; step <= 6; step++) {
      const cand = (this.p2ActiveSlot + dir * step + 6) % 6;
      if (this.p2Slots[cand] || cand === 0) {
        this.p2ActiveSlot = cand;
        break;
      }
    }
    this.refreshP2HeldWeaponMesh();
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  private terrainHeightAt(x: number, z: number): number {
    if (this.activeGameMode === 'arena_1v1') {
      return ARENA_FLOOR_Y;
    }
    return groundHeightAt(x, z, this.activeMapId);
  }

  private applyGameModeWorld(mode: GameMode): void {
    this.activeGameMode = mode;
    if (this.islandCollidersBackup.length === 0) {
      this.islandCollidersBackup = [...this.builtWorld.colliders];
    }

    if (mode === 'arena_1v1') {
      if (!this.arena) {
        this.arena = buildArena1v1();
        this.worldScene.add(this.arena.group);
      }
      this.builtWorld.group.visible = false;
      this.stormMesh.visible = false;
      this.busGroup.visible = false;
      this.arena.group.visible = true;
      this.builtWorld.colliders = [...this.arena.colliders];
      this.onMinimapReady(this.arena.minimapCanvas);
    } else {
      if (this.arena) {
        this.arena.group.visible = false;
      }
      this.builtWorld.group.visible = true;
      this.stormMesh.visible = true;
      this.builtWorld.colliders = [...this.islandCollidersBackup];
      this.onMinimapReady(this.builtWorld.minimapCanvas);
    }
  }

  public dropActiveItem(): void {
    if (this.screen !== 'playing' || !this.pAlive) return;
    const item = this.slots[this.activeSlot];
    if (!canDropSlotItem(item) || !item) return;
    const pos = computeDropPosition(this.px, this.py, this.pz, this.pYaw, 2.2);
    this.slots[this.activeSlot] = null;
    this.isReloading = false;
    this.isUsingConsumable = false;
    this.spawnPickup(pos.x, pos.y, pos.z, item.kind, { ...item });
    this.refreshHeldWeaponMesh();
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  public dropP2ActiveItem(): void {
    if (this.screen !== 'playing' || !this.twoPlayerMode || !this.p2Alive) return;
    const item = this.p2Slots[this.p2ActiveSlot];
    if (!canDropSlotItem(item) || !item) return;
    const pos = computeDropPosition(this.p2x, this.p2y, this.p2z, this.p2Yaw, 2.2);
    this.p2Slots[this.p2ActiveSlot] = null;
    this.p2IsReloading = false;
    this.p2IsUsingConsumable = false;
    this.spawnPickup(pos.x, pos.y, pos.z, item.kind, { ...item });
    this.refreshP2HeldWeaponMesh();
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  private resetExtraPlayersState(): void {
    const splitCount = this.getEffectiveSplitCount();
    for (const ep of this.extraPlayers) {
      const active = ep.slotNum <= splitCount;
      ep.alive = active;
      ep.downed = false;
      ep.bleedOut = 0;
      ep.reviveProgress = 0;
      ep.health = 100;
      ep.shield = 0;
      ep.vx = 0;
      ep.vy = 0;
      ep.vz = 0;
      ep.coyote = 0;
      ep.jumpBuffer = 0;
      ep.crouchToggled = false;
      ep.grounded = true;
      ep.onBus = false;
      ep.dropping = false;
      ep.isGliding = false;
      ep.skydiveElapsed = 0;
      ep.animState = 'idle';
      ep.landTimer = 0;
      ep.hitFlashTimer = 0;
      ep.shootTimer = 0;
      ep.boogieTimer = 0;
      ep.recoilPitch = 0;
      ep.recoilYaw = 0;
      ep.cameraDist = 3.75;
      ep.currentFov = 68;
      ep.slots = [
        { uid: `p${ep.slotNum}_pickaxe`, kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
        null,
        null,
        null,
        null,
        null,
      ];
      ep.activeSlot = 0;
      ep.ammo = { light: 36, medium: 30, shells: 10, heavy: 6, rockets: 2 };
      ep.materials = { wood: 90, stone: 30, metal: 20 };
      ep.fireCooldown = 0;
      ep.isReloading = false;
      ep.reloadTimer = 0;
      ep.reloadTotal = 1;
      ep.isUsingConsumable = false;
      ep.consumableTimer = 0;
      ep.consumableTotal = 1;
      ep.buildMode = false;
      ep.buildCooldown = 0;
      ep.buildPreviewGroup.visible = false;
      ep.eliminations = 0;
      ep.hitmarkerTimer = 0;
      ep.hitmarkerHeadshot = false;
      ep.damageFlashTimer = 0;
      ep.stormDamageAccum = 0;
      ep.respawnTimer = 0;
      ep.activeEmote = null;
      ep.emoteIndex = 0;
      ep.gamepadSnap = emptyGamepadSnapshot();
      ep.rig.root.visible = active;
      ep.rig.root.scale.setScalar(1);
      ep.rig.glider.visible = false;
      ep.rig.poseInitialized = false;
      ep.rig.gaitPhase = 0;
      this.refreshExtraPlayerHeldWeaponMesh(ep);
      animateCharacterRig(ep.rig, 'idle', 0, 0, true);
    }
  }

  private setupExtraPlayersForArena(): void {
    const splitCount = this.getEffectiveSplitCount();
    for (const ep of this.extraPlayers) {
      if (ep.slotNum > splitCount) {
        ep.alive = false;
        ep.rig.root.visible = false;
        continue;
      }
      ep.alive = true;
      ep.downed = false;
      ep.health = 100;
      ep.shield = 100;
      ep.x = ep.slotNum === 3 ? -4.5 : 4.5;
      ep.y = ARENA_FLOOR_Y;
      ep.z = -12;
      ep.vx = ep.vy = ep.vz = 0;
      ep.yaw = Math.PI;
      ep.pitch = 0.06;
      ep.grounded = true;
      ep.materials = { wood: 999, stone: 999, metal: 999 };
      ep.ammo = { light: 999, medium: 999, shells: 999, heavy: 999, rockets: 99 };
      ep.slots = [
        { uid: `p${ep.slotNum}_pickaxe`, kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
        { uid: `a${ep.slotNum}_pump`, kind: 'weapon', id: 'pump_shotgun', rarity: 'epic', ammoInMag: 5, count: 1 },
        { uid: `a${ep.slotNum}_ar`, kind: 'weapon', id: 'assault_rifle', rarity: 'legendary', ammoInMag: 30, count: 1 },
        null,
        null,
        null,
      ];
      ep.activeSlot = 1;
      ep.rig.updateGlider(this.settings.selectedGlider ?? 'default');
      ep.rig.root.position.set(ep.x, ep.y, ep.z);
      ep.rig.root.rotation.y = ep.yaw + Math.PI;
      ep.rig.root.visible = true;
      this.refreshExtraPlayerHeldWeaponMesh(ep);
    }
  }

  private positionExtraPlayersNear(cx: number, cz: number, mats: number, autostartGear = false): void {
    const splitCount = this.getEffectiveSplitCount();
    for (const ep of this.extraPlayers) {
      if (ep.slotNum > splitCount) {
        ep.alive = false;
        ep.rig.root.visible = false;
        continue;
      }
      ep.alive = true;
      const offX = ep.slotNum === 3 ? -2.8 : 5.4;
      const offZ = ep.slotNum === 3 ? 2.6 : 2.6;
      ep.x = cx + offX;
      ep.z = cz + offZ;
      ep.y = Math.max(WATER_LEVEL + 0.1, groundHeightAt(ep.x, ep.z, this.activeMapId));
      ep.yaw = this.pYaw;
      ep.pitch = 0.08;
      ep.grounded = true;
      if (mats > 0) {
        ep.materials = { wood: mats, stone: mats, metal: mats };
      }
      if (autostartGear) {
        ep.shield = 50;
        ep.slots[1] = {
          uid: `p${ep.slotNum}_starter_ar`,
          kind: 'weapon',
          id: 'assault_rifle',
          rarity: 'rare',
          ammoInMag: 30,
          count: 1,
        };
        ep.slots[2] = {
          uid: `p${ep.slotNum}_starter_pump`,
          kind: 'weapon',
          id: 'pump_shotgun',
          rarity: 'uncommon',
          ammoInMag: 5,
          count: 1,
        };
        ep.ammo = { light: 60, medium: 90, shells: 20, heavy: 8, rockets: 2 };
        ep.activeSlot = 1;
      }
      ep.rig.root.position.set(ep.x, ep.y, ep.z);
      ep.rig.root.rotation.y = ep.yaw + Math.PI;
      ep.rig.root.visible = true;
      this.refreshExtraPlayerHeldWeaponMesh(ep);
    }
  }

  private jumpExtraPlayerFromBus(ep: (typeof this.extraPlayers)[number]): void {
    if (!ep.onBus) return;
    ep.onBus = false;
    ep.dropping = true;
    ep.rig.root.visible = true;
    ep.x = this.busGroup.position.x + (ep.slotNum === 3 ? -2.2 : 2.4);
    ep.y = this.busGroup.position.y - 2.5;
    ep.z = this.busGroup.position.z - 1.4;
    ep.vx = 0;
    ep.vy = -12;
    ep.vz = 0;
    ep.pitch = 0.55;
    ep.grounded = false;
    ep.isGliding = false;
    ep.skydiveElapsed = 0;
    ep.rig.glider.visible = false;
    ep.rig.heldWeaponGroup.visible = false;
    if (this.screen === 'bus' && !this.p1OnBus && !this.p2OnBus) {
      this.screen = 'dropping';
    }
    this.audio.playJump();
    this.updateCameraAspects();
    this.emitHudNow();
  }

  private refreshExtraPlayerHeldWeaponMesh(ep: (typeof this.extraPlayers)[number]): void {
    while (ep.rig.heldWeaponGroup.children.length > 0) {
      ep.rig.heldWeaponGroup.remove(ep.rig.heldWeaponGroup.children[0]);
    }
    const item = ep.slots[ep.activeSlot];
    if (!item) return;
    if (item.kind === 'weapon') {
      const style = item.id === 'pickaxe' ? (this.settings.selectedPickaxe ?? 'default') : 'default';
      ep.rig.heldWeaponGroup.add(createWeaponModel(item.id as WeaponId, item.rarity, style));
    } else if (item.kind === 'consumable') {
      ep.rig.heldWeaponGroup.add(createConsumableModel(item.id as ConsumableId));
    }
  }

  private cycleExtraPlayerSlot(ep: (typeof this.extraPlayers)[number], dir: -1 | 1): void {
    ep.activeEmote = null;
    ep.buildMode = false;
    ep.isReloading = false;
    ep.isUsingConsumable = false;
    ep.fireCooldown = 0;
    for (let step = 1; step <= 6; step++) {
      const cand = (ep.activeSlot + dir * step + 6) % 6;
      if (ep.slots[cand] || cand === 0) {
        ep.activeSlot = cand;
        break;
      }
    }
    this.refreshExtraPlayerHeldWeaponMesh(ep);
    this.audio.playMenuClick();
  }

  private tryStartExtraPlayerReload(ep: (typeof this.extraPlayers)[number]): void {
    if (ep.isReloading || ep.isUsingConsumable || ep.buildMode) return;
    const item = ep.slots[ep.activeSlot];
    if (!item || item.kind !== 'weapon') return;
    const def = WEAPON_DEFS[item.id as WeaponId];
    if (def.ammoType === 'none' || item.ammoInMag >= def.magSize) return;
    if (ep.ammo[def.ammoType] <= 0) return;
    ep.isReloading = true;
    ep.reloadTotal = def.reloadTime;
    ep.reloadTimer = def.reloadTime;
    this.audio.playReload();
  }

  private tryExtraPlayerInteract(ep: (typeof this.extraPlayers)[number]): void {
    if (this.activeGameMode === 'arena_1v1') {
      const wallHit = this.raycastArenaWeaponWall(ep.cam, 0, 0);
      if (wallHit) {
        const entry = wallHit.entry;
        const newItem: InventoryItem =
          entry.kind === 'weapon'
            ? {
                uid: `wall_${++this.pickupSeq}`,
                kind: 'weapon',
                id: entry.id as WeaponId,
                rarity: entry.rarity,
                ammoInMag: WEAPON_DEFS[entry.id as WeaponId].magSize,
                count: 1,
              }
            : {
                uid: `wall_${++this.pickupSeq}`,
                kind: 'consumable',
                id: entry.id as ConsumableId,
                rarity: entry.rarity,
                ammoInMag: 0,
                count: entry.id === 'small_shield' ? 3 : 1,
              };
        const res = addItemToInventory(ep.slots, newItem, ep.activeSlot);
        ep.slots = res.slots;
        ep.activeSlot = res.placedSlot;
        ep.ammo = { light: 999, medium: 999, shells: 999, heavy: 999, rockets: 99 };
        this.refreshExtraPlayerHeldWeaponMesh(ep);
        this.audio.playPickup();
        this.spawnParticles(wallHit.point.x, wallHit.point.y, wallHit.point.z, 0x38e4ff, 8);
        return;
      }
    }
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(c.x - ep.x, c.z - ep.z) < 3.4 && Math.abs(c.y - ep.y) < 2.6) {
        c.opened = true;
        this.audio.playChestOpen();
        this.spawnChestLoot(c.x, c.y, c.z);
        this.spawnParticles(c.x, c.y + 0.8, c.z, 0xfacc15, 16);
        return;
      }
    }
    for (const fg of this.forages) {
      if (!fg.collected && Math.hypot(fg.x - ep.x, fg.z - ep.z) < 2.8 && Math.abs(fg.y - ep.y) < 2.2) {
        if (fg.kind === 'mushroom' && ep.shield < ep.maxShield) {
          ep.shield = Math.min(ep.maxShield, ep.shield + 10);
          fg.collected = true;
          this.worldScene.remove(fg.group);
          this.audio.playPickup();
          return;
        } else if (fg.kind === 'apple' && ep.health < ep.maxHealth) {
          ep.health = Math.min(ep.maxHealth, ep.health + 10);
          fg.collected = true;
          this.worldScene.remove(fg.group);
          this.audio.playPickup();
          return;
        }
      }
    }
    let closest: LootPickup | null = null;
    let bestD = 3.4;
    for (const p of this.pickups) {
      if (p.collected) continue;
      const d = Math.hypot(p.x - ep.x, p.z - ep.z);
      if (d < bestD && Math.abs(p.y - ep.y) < 2.6) {
        bestD = d;
        closest = p;
      }
    }
    if (closest) {
      if (closest.kind === 'ammo' && closest.ammoType && closest.ammoAmount) {
        ep.ammo[closest.ammoType] += closest.ammoAmount;
      } else if (closest.kind === 'material' && closest.materialType && closest.materialAmount) {
        ep.materials[closest.materialType] += closest.materialAmount;
      } else if (closest.item) {
        const res = addItemToInventory(ep.slots, closest.item, ep.activeSlot);
        ep.slots = res.slots;
        if (ep.activeSlot === 0) ep.activeSlot = res.placedSlot;
        if (res.replaced) {
          this.spawnPickup(ep.x, ep.y, ep.z, res.replaced.kind, res.replaced);
        }
        if (closest.item.kind === 'weapon') {
          const def = WEAPON_DEFS[closest.item.id as WeaponId];
          if (def.ammoType !== 'none') ep.ammo[def.ammoType] += def.magSize;
        }
        this.refreshExtraPlayerHeldWeaponMesh(ep);
      }
      closest.collected = true;
      this.worldScene.remove(closest.mesh);
      this.audio.playPickup();
    }
  }

  private damageExtraPlayer(ep: (typeof this.extraPlayers)[number], amount: number, attackerName: string, weaponName: string): void {
    if (!ep.alive || amount <= 0) return;
    if (this.activeGameMode === 'sandbox') return;
    const res = applyDamageToVitals(ep.health, ep.shield, amount);
    ep.health = res.health;
    ep.shield = res.shield;
    ep.damageFlashTimer = 0.28;
    ep.hitFlashTimer = 0.14;
    if (ep.boogieTimer > 0) ep.boogieTimer = 0;
    ep.activeEmote = null;
    this.audio.playPlayerHurt();
    if (res.eliminated) {
      ep.alive = false;
      ep.buildMode = false;
      ep.buildPreviewGroup.visible = false;
      this.pushKillFeed(attackerName, `Player ${ep.slotNum}`, weaponName, true);
      this.spawnEliminationDrone(ep.x, ep.y, ep.z, ep.rig, true);
      if (this.activeGameMode === 'arena_1v1') {
        if (attackerName === 'Player 1') this.eliminations += 1;
        else if (attackerName === 'Player 2') this.p2Eliminations += 1;
        ep.respawnTimer = 1.6;
        this.showEventBanner(`P${ep.slotNum} ELIMINATED — RESPAWNING...`);
      } else if (this.activeGameMode === 'team_rumble' || this.activeGameMode === 'gun_game') {
        if (this.activeGameMode === 'team_rumble') this.teamRedScore += 1;
        ep.respawnTimer = 2.4;
      } else {
        this.showEventBanner(`PLAYER ${ep.slotNum} ELIMINATED!`);
      }
    }
  }

  private raycastArenaWeaponWall(cam: THREE.PerspectiveCamera, ndcX: number, ndcY: number): { entry: ArenaWallEntry; point: THREE.Vector3 } | null {
    if (this.activeGameMode !== 'arena_1v1' || !this.arena || this.arena.wallHitMeshes.length === 0) return null;
    this.wallNdc.set(ndcX, ndcY);
    this.wallRaycaster.setFromCamera(this.wallNdc, cam);
    this.wallRaycaster.far = 75;
    const hits = this.wallRaycaster.intersectObjects(this.arena.wallHitMeshes, false);
    if (hits.length === 0) return null;
    const entry = hits[0].object.userData.wallEntry as ArenaWallEntry | undefined;
    if (!entry) return null;
    return { entry, point: hits[0].point };
  }

  private grantWallEntryToP1(entry: ArenaWallEntry, point: THREE.Vector3): void {
    const newItem: InventoryItem =
      entry.kind === 'weapon'
        ? {
            uid: `wall_${++this.pickupSeq}`,
            kind: 'weapon',
            id: entry.id as WeaponId,
            rarity: entry.rarity,
            ammoInMag: WEAPON_DEFS[entry.id as WeaponId].magSize,
            count: 1,
          }
        : {
            uid: `wall_${++this.pickupSeq}`,
            kind: 'consumable',
            id: entry.id as ConsumableId,
            rarity: entry.rarity,
            ammoInMag: 0,
            count: entry.id === 'chug_jug' ? 1 : 3,
          };
    const res = addItemToInventory(this.slots, newItem, this.activeSlot);
    this.slots = res.slots;
    this.activeSlot = res.placedSlot;
    this.buildMode = false;
    this.buildPreviewGroup.visible = false;
    this.isReloading = false;
    this.isUsingConsumable = false;
    this.fireCooldown = 0;
    if (entry.kind === 'weapon') {
      const def = WEAPON_DEFS[entry.id as WeaponId];
      if (def.ammoType !== 'none') {
        this.ammo[def.ammoType] = Math.max(this.ammo[def.ammoType], def.ammoType === 'rockets' ? 99 : 999);
      }
    }
    this.refreshHeldWeaponMesh();
    this.spawnParticles(point.x, point.y, point.z + 0.3, new THREE.Color(RARITY_COLORS[entry.rarity]).getHex(), 12);
    this.audio.playPickup();
    this.showEventBanner(`EQUIPPED ${entry.label}!`);
    this.emitHudNow();
  }

  private grantWallEntryToP2(entry: ArenaWallEntry, point: THREE.Vector3): void {
    const newItem: InventoryItem =
      entry.kind === 'weapon'
        ? {
            uid: `wall_p2_${++this.pickupSeq}`,
            kind: 'weapon',
            id: entry.id as WeaponId,
            rarity: entry.rarity,
            ammoInMag: WEAPON_DEFS[entry.id as WeaponId].magSize,
            count: 1,
          }
        : {
            uid: `wall_p2_${++this.pickupSeq}`,
            kind: 'consumable',
            id: entry.id as ConsumableId,
            rarity: entry.rarity,
            ammoInMag: 0,
            count: entry.id === 'chug_jug' ? 1 : 3,
          };
    const res = addItemToInventory(this.p2Slots, newItem, this.p2ActiveSlot);
    this.p2Slots = res.slots;
    this.p2ActiveSlot = res.placedSlot;
    this.p2BuildMode = false;
    this.p2BuildPreviewGroup.visible = false;
    this.p2BuildPreviewInitialized = false;
    this.p2IsReloading = false;
    this.p2IsUsingConsumable = false;
    this.p2FireCooldown = 0;
    if (entry.kind === 'weapon') {
      const def = WEAPON_DEFS[entry.id as WeaponId];
      if (def.ammoType !== 'none') {
        this.p2Ammo[def.ammoType] = Math.max(this.p2Ammo[def.ammoType], def.ammoType === 'rockets' ? 99 : 999);
      }
    }
    this.refreshP2HeldWeaponMesh();
    this.spawnParticles(point.x, point.y, point.z + 0.3, new THREE.Color(RARITY_COLORS[entry.rarity]).getHex(), 12);
    this.audio.playPickup();
    this.emitHudNow();
  }

  private setupArena1v1State(): void {
    this.applyGameModeWorld('arena_1v1');
    this.resetMatchWorld();
    // Re-apply arena colliders after resetMatchWorld cleared structures
    if (this.arena) {
      this.builtWorld.colliders = [...this.arena.colliders];
    }
    // Remove random island loot/chests/llamas/bots from the arena
    for (const c of this.chests) this.worldScene.remove(c.group);
    this.chests = [];
    for (const p of this.pickups) this.worldScene.remove(p.mesh);
    this.pickups = [];
    for (const ll of this.llamas) this.worldScene.remove(ll.group);
    this.llamas = [];
    for (const lp of this.launchPads) this.worldScene.remove(lp.group);
    this.launchPads = [];
    for (const fg of this.forages) this.worldScene.remove(fg.group);
    this.forages = [];
    for (const b of this.bots) this.worldScene.remove(b.rig.root);
    this.bots = [];
    this.clearRemotePeers();

    // Place 2 super bounce pads inside the 1v1 Arena
    const arenaPadPositions: [number, number][] = [
      [-12, -2],
      [12, -2],
    ];
    for (const [px, pz] of arenaPadPositions) {
      const lpGroup = createLaunchPadModel();
      lpGroup.position.set(px, ARENA_FLOOR_Y + 0.08, pz);
      this.worldScene.add(lpGroup);
      this.launchPads.push({
        group: lpGroup,
        x: px,
        y: ARENA_FLOOR_Y + 0.08,
        z: pz,
        cooldown: 0,
        bounceAnim: 0,
      });
    }

    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.audio.setMusic('gameplay');
    netClient.updateProfile({ status: 'in_1v1' });
    this.arenaRespawnP1 = 0;
    this.arenaRespawnP2 = 0;
    this.arenaRespawnBot = 0;

    const currentRoom = netClient.getSnapshot().currentRoom;
    const isOnlineDuel = Boolean(currentRoom && currentRoom.members.length > 1);

    // Player 1 spawns facing North directly at the center 1v1 ramps & Giant Weapon Wall
    this.px = this.twoPlayerMode ? -4.5 : 0;
    this.pz = 12;
    this.py = ARENA_FLOOR_Y;
    this.pYaw = 0;
    this.pPitch = 0.06;
    this.pHealth = 100;
    this.pShield = 100;
    this.pGrounded = true;
    this.materials = { wood: 999, stone: 999, metal: 999 };
    this.ammo = { light: 999, medium: 999, shells: 999, heavy: 999, rockets: 99 };
    this.slots = [
      { uid: 'pickaxe', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
      { uid: 'a1_pump', kind: 'weapon', id: 'pump_shotgun', rarity: 'epic', ammoInMag: 5, count: 1 },
      { uid: 'a1_ar', kind: 'weapon', id: 'assault_rifle', rarity: 'legendary', ammoInMag: 30, count: 1 },
      null,
      null,
      null,
    ];
    this.activeSlot = 1;
    this.playerRig.updateGlider(this.settings.selectedGlider ?? 'default');
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw + Math.PI;
    this.playerRig.root.visible = true;
    this.refreshHeldWeaponMesh();

    if (this.twoPlayerMode) {
      const splitCount = this.getEffectiveSplitCount();
      this.totalPlayers = splitCount;
      this.p2x = 4.5;
      this.p2z = 12;
      this.p2y = ARENA_FLOOR_Y;
      this.p2Yaw = 0;
      this.p2Pitch = 0.06;
      this.p2Health = 100;
      this.p2Shield = 100;
      this.p2Alive = true;
      this.p2Grounded = true;
      this.p2Materials = { wood: 999, stone: 999, metal: 999 };
      this.p2Ammo = { light: 999, medium: 999, shells: 999, heavy: 999, rockets: 99 };
      this.p2Slots = [
        { uid: 'p2_pickaxe', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
        { uid: 'a2_pump', kind: 'weapon', id: 'pump_shotgun', rarity: 'epic', ammoInMag: 5, count: 1 },
        { uid: 'a2_ar', kind: 'weapon', id: 'assault_rifle', rarity: 'legendary', ammoInMag: 30, count: 1 },
        null,
        null,
        null,
      ];
      this.p2ActiveSlot = 1;
      this.p2Rig.updateGlider(this.settings.selectedGlider ?? 'default');
      this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
      this.p2Rig.root.rotation.y = this.p2Yaw + Math.PI;
      this.p2Rig.root.visible = true;
      this.refreshP2HeldWeaponMesh();
      this.setupExtraPlayersForArena();
    } else if (isOnlineDuel) {
      this.totalPlayers = Math.max(2, currentRoom?.members.length ?? 2);
      const isGuest = currentRoom && netClient.getSnapshot().profile?.playerId !== currentRoom.hostId;
      if (isGuest) {
        this.px = 0;
        this.pz = -10;
        this.pYaw = Math.PI;
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.rotation.y = this.pYaw + Math.PI;
      }
    } else {
      // Spawn 1 dedicated 1v1 Duel Bot across the arena!
      this.totalPlayers = 2;
      const botSkin = SKINS[2]?.id ?? 'jonesy';
      const rig = createCharacterRig(botSkin, this.textures);
      const bx = 0;
      const bz = -10;
      rig.root.position.set(bx, ARENA_FLOOR_Y, bz);
      rig.root.visible = true;
      rig.heldWeaponGroup.add(createWeaponModel('assault_rifle', 'rare'));
      this.worldScene.add(rig.root);
      this.bots.push({
        id: 'bot_1v1',
        name: '1v1_DUEL_BOT',
        skinId: botSkin,
        rig,
        x: bx,
        y: ARENA_FLOOR_Y,
        z: bz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        health: 100,
        maxHealth: 100,
        shield: 100,
        maxShield: 100,
        alive: true,
        grounded: true,
        state: 'ENGAGING',
        animState: 'idle',
        weaponId: 'assault_rifle',
        rarity: 'rare',
        ammoInMag: 30,
        reloadTimer: 0,
        fireCooldown: 1.0,
        decisionTimer: 0.5,
        targetX: bx,
        targetZ: bz,
        targetBotId: null,
        accuracy: 0.72,
        aggression: 0.9,
        strafeDir: 1,
        koTimer: 0,
        hitFlashTimer: 0,
        shootTimer: 0,
        boogieTimer: 0,
        buildCooldown: 0,
        jumpCooldown: 0,
        aiTickOffset: 0,
        dropAtBusProgress: 0,
        targetPoiIdx: 0,
      });
    }

    this.showEventBanner(isOnlineDuel ? 'ONLINE 1V1 ARENA — FIGHT!' : '1V1 ARENA — CLICK ANY WEAPON ON THE WALL!');
    this.updateCameraAspects();
    this.emitHudNow();
  }

  public startNewMatch(twoPlayer?: boolean, mode?: GameMode): void {
    this.stopEmote();
    this.stopP2Emote();
    this.emoteWheelOpen = false;
    this.audio.unlock();
    this.audio.playMenuClick();
    if (this.isMobilePort || this.touchActive) {
      this.twoPlayerMode = false;
      this.splitPlayerCount = 1;
    } else if (twoPlayer !== undefined) {
      this.twoPlayerMode = twoPlayer;
      this.splitPlayerCount = twoPlayer ? Math.max(2, this.settings.splitPlayerCount ?? 2) as 2 | 3 | 4 : 1;
    } else {
      const savedCount = this.settings.splitPlayerCount ?? (this.settings.twoPlayerMode ? 2 : 1);
      this.splitPlayerCount = savedCount >= 2 ? savedCount : 1;
      this.twoPlayerMode = this.splitPlayerCount >= 2;
    }
    const targetMode: GameMode = mode ?? this.settings.gameMode ?? this.activeGameMode ?? 'island';
    if (targetMode === 'arena_1v1') {
      this.setupArena1v1State();
      return;
    }
    if (targetMode === 'zone_wars') {
      this.setupSpecialIslandMode('zone_wars');
      return;
    }
    if (targetMode === 'team_rumble') {
      this.setupSpecialIslandMode('team_rumble');
      return;
    }
    if (targetMode === 'gun_game') {
      this.setupSpecialIslandMode('gun_game');
      return;
    }
    if (targetMode === 'sandbox') {
      this.setupSpecialIslandMode('sandbox');
      return;
    }
    this.switchIslandMap(this.pickMatchMapId());
    this.applyGameModeWorld('island');
    this.resetMatchWorld();
    this.clearRemotePeers();
    this.screen = 'waiting';
    this.waitingTimer = 3.5;
    document.body.dataset.state = 'playing';
    this.audio.setMusic('waiting');
    netClient.updateProfile({ status: this.isOnlineDuos() ? 'in_duos' : 'in_island' });

    // Place player(s) on Dusty Depot / Cinder Yard south yard facing the warehouses
    this.px = this.activeMapId === 'canyon' ? 25 : 22;
    this.pz = this.activeMapId === 'canyon' ? 38 : 34;
    this.py = groundHeightAt(this.px, this.pz, this.activeMapId);
    this.pYaw = 0;
    this.pPitch = 0.06;

    if (this.twoPlayerMode) {
      this.p2x = this.px + 4;
      this.p2z = this.pz;
      this.p2y = groundHeightAt(this.p2x, this.p2z, this.activeMapId);
      this.p2Yaw = 0;
      this.p2Pitch = 0.06;
      this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
      this.p2Rig.root.visible = true;
      this.positionExtraPlayersNear(this.px, this.pz, 0);
    }

    this.updateCameraAspects();
    this.emitHudNow();
  }

  private grantStackedLoadout(matsAmount: number, includeGrappler: boolean): void {
    this.slots = [
      { uid: 'pickaxe', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
      { uid: 'zw_ar', kind: 'weapon', id: 'assault_rifle', rarity: 'epic', ammoInMag: WEAPON_DEFS.assault_rifle.magSize, count: 1 },
      { uid: 'zw_pump', kind: 'weapon', id: 'pump_shotgun', rarity: 'epic', ammoInMag: WEAPON_DEFS.pump_shotgun.magSize, count: 1 },
      { uid: 'zw_smg', kind: 'weapon', id: includeGrappler ? 'grappler' : 'smg', rarity: 'rare', ammoInMag: WEAPON_DEFS[includeGrappler ? 'grappler' : 'smg'].magSize, count: 1 },
      { uid: 'zw_mini', kind: 'consumable', id: 'small_shield', rarity: 'uncommon', ammoInMag: 0, count: 4 },
      { uid: 'zw_big', kind: 'consumable', id: 'big_shield', rarity: 'rare', ammoInMag: 0, count: 2 },
    ];
    this.activeSlot = 1;
    this.ammo = { light: 300, medium: 300, shells: 90, heavy: 60, rockets: 12 };
    this.materials = { wood: matsAmount, stone: matsAmount, metal: matsAmount };
    this.pShield = 100;
    this.pHealth = 100;
    this.refreshHeldWeaponMesh();
  }

  private equipGunGameWeapon(level: number): void {
    const safeLvl = Math.max(0, Math.min(GUN_GAME_LADDER.length - 1, level));
    const wid = GUN_GAME_LADDER[safeLvl];
    const def = WEAPON_DEFS[wid];
    this.slots = [
      { uid: 'pickaxe', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
      { uid: `gg_${safeLvl}_${wid}`, kind: 'weapon', id: wid, rarity: safeLvl >= 8 ? 'legendary' : safeLvl >= 4 ? 'epic' : 'rare', ammoInMag: def.magSize, count: 1 },
      null,
      null,
      null,
      null,
    ];
    this.activeSlot = 1;
    this.ammo = { light: 999, medium: 999, shells: 999, heavy: 999, rockets: 99 };
    this.isReloading = false;
    this.refreshHeldWeaponMesh();
  }

  public spawnSandboxBot(): void {
    if (this.activeGameMode !== 'sandbox' || this.bots.length >= 24) return;
    const dist = 16 + Math.random() * 8;
    const ang = Math.random() * 0.5 - 0.25;
    const bx = THREE.MathUtils.clamp(this.px - Math.sin(this.pYaw + ang) * dist, -ISLAND_HALF_SIZE + 20, ISLAND_HALF_SIZE - 20);
    const bz = THREE.MathUtils.clamp(this.pz - Math.cos(this.pYaw + ang) * dist, -ISLAND_HALF_SIZE + 20, ISLAND_HALF_SIZE - 20);
    const by = Math.max(WATER_LEVEL + 0.5, groundHeightAt(bx, bz, this.activeMapId));
    const idx = this.bots.length;
    const skin = SKINS[(idx + 3) % SKINS.length].id;
    const rig = createCharacterRig(skin, this.textures);
    rig.root.position.set(bx, by, bz);
    rig.root.visible = true;
    const wid: WeaponId = idx % 2 === 0 ? 'assault_rifle' : 'pump_shotgun';
    rig.heldWeaponGroup.add(createWeaponModel(wid, 'rare'));
    this.worldScene.add(rig.root);
    const archetypes: Array<NonNullable<BotActor['archetype']>> = ['builder', 'flanker', 'rusher', 'sniper'];
    const arch = archetypes[idx % archetypes.length];
    this.bots.push({
      id: `sandbox_bot_${Date.now()}_${idx}`,
      name: `Target ${idx + 1}`,
      skinId: skin,
      rig,
      x: bx,
      y: by,
      z: bz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.atan2(this.px - bx, this.pz - bz),
      health: 100,
      maxHealth: 100,
      shield: 50,
      maxShield: 100,
      alive: true,
      grounded: true,
      state: 'ENGAGING',
      animState: 'idle',
      weaponId: wid,
      rarity: 'rare',
      ammoInMag: WEAPON_DEFS[wid].magSize,
      reloadTimer: 0,
      fireCooldown: 0.9,
      decisionTimer: 0.5,
      targetX: this.px,
      targetZ: this.pz,
      targetBotId: 'player',
      accuracy: 0.48,
      aggression: 0.72,
      strafeDir: idx % 2 === 0 ? 1 : -1,
      koTimer: 0,
      hitFlashTimer: 0,
      shootTimer: 0,
      boogieTimer: 0,
      buildCooldown: 1.5,
      aiTickOffset: idx % 3,
      dropAtBusProgress: 0,
      targetPoiIdx: 0,
      archetype: arch,
      mats: 200,
    });
    this.showEventBanner(`SPAWNED ${arch.toUpperCase()} BOT (${this.bots.filter((b) => b.alive).length})`);
    this.audio.playPickup();
    this.emitHudNow();
  }

  private setupSpecialIslandMode(mode: 'zone_wars' | 'team_rumble' | 'gun_game' | 'sandbox'): void {
    this.switchIslandMap(this.pickMatchMapId());
    this.applyGameModeWorld(mode);
    this.resetMatchWorld();
    this.clearRemotePeers();
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.audio.setMusic('gameplay');
    this.stormMesh.visible = mode !== 'sandbox';

    const cx = this.activeMapId === 'canyon' ? 18 : 22;
    const cz = this.activeMapId === 'canyon' ? 28 : 26;
    this.px = cx;
    this.pz = cz;
    this.py = groundHeightAt(this.px, this.pz, this.activeMapId);
    this.pYaw = 0;
    this.pPitch = 0.06;
    this.pGrounded = true;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.visible = true;

    // Trim existing bots and repurpose cleanly per mode
    for (const b of this.bots) this.worldScene.remove(b.rig.root);
    this.bots = [];

    const spawnModeBots = (count: number, radiusMin: number, radiusMax: number, armed: boolean, assignTeams: boolean) => {
      const archetypes: Array<NonNullable<BotActor['archetype']>> = ['builder', 'flanker', 'rusher', 'sniper', 'survivor'];
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
        const r = radiusMin + Math.random() * (radiusMax - radiusMin);
        const bx = THREE.MathUtils.clamp(cx + Math.cos(ang) * r, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
        const bz = THREE.MathUtils.clamp(cz + Math.sin(ang) * r, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
        const by = Math.max(WATER_LEVEL + 0.5, groundHeightAt(bx, bz, this.activeMapId));
        const team: 'blue' | 'red' | undefined = assignTeams ? (i < Math.floor((count - 1) / 2) ? 'blue' : 'red') : undefined;
        const skin: SkinId = team === 'blue' ? 'brite_bomber' : team === 'red' ? 'omega' : SKINS[i % SKINS.length].id;
        const rig = createCharacterRig(skin, this.textures);
        rig.root.position.set(bx, by, bz);
        rig.root.visible = true;
        const wid: WeaponId = mode === 'gun_game' ? GUN_GAME_LADDER[0] : armed ? (i % 3 === 0 ? 'pump_shotgun' : i % 3 === 1 ? 'assault_rifle' : 'smg') : 'pickaxe';
        const rar: Rarity = mode === 'zone_wars' ? 'epic' : 'rare';
        rig.heldWeaponGroup.add(createWeaponModel(wid, rar));
        this.worldScene.add(rig.root);
        const arch = archetypes[i % archetypes.length];
        this.bots.push({
          id: `mode_bot_${i}`,
          name: team === 'blue' ? `Ally ${i + 1}` : BOT_NAMES[i % BOT_NAMES.length],
          skinId: skin,
          rig,
          x: bx,
          y: by,
          z: bz,
          vx: 0,
          vy: 0,
          vz: 0,
          yaw: Math.atan2(cx - bx, cz - bz),
          health: 100,
          maxHealth: 100,
          shield: mode === 'zone_wars' ? 75 : 50,
          maxShield: 100,
          alive: true,
          grounded: true,
          state: 'EXPLORING',
          animState: 'idle',
          weaponId: wid,
          rarity: rar,
          ammoInMag: WEAPON_DEFS[wid].magSize,
          reloadTimer: 0,
          fireCooldown: 0.7 + Math.random() * 0.5,
          decisionTimer: 0.4 + Math.random() * 0.8,
          targetX: cx + (Math.random() - 0.5) * 40,
          targetZ: cz + (Math.random() - 0.5) * 40,
          targetBotId: null,
          accuracy: arch === 'sniper' ? 0.68 : 0.52 + (i % 3) * 0.08,
          aggression: 0.75,
          strafeDir: i % 2 === 0 ? 1 : -1,
          koTimer: 0,
          hitFlashTimer: 0,
          shootTimer: 0,
          boogieTimer: 0,
          buildCooldown: 0.6,
          aiTickOffset: i % 3,
          dropAtBusProgress: 0,
          targetPoiIdx: i % getIslandPois(this.activeMapId).length,
          archetype: arch,
          mats: mode === 'zone_wars' ? 350 : 120,
          team,
          gunGameLevel: 0,
          respawnTimer: 0,
        });
      }
    };

    if (mode === 'zone_wars') {
      this.grantStackedLoadout(500, true);
      this.storm = {
        phaseIndex: 2,
        currentX: cx,
        currentZ: cz,
        currentRadius: 115,
        startX: cx,
        startZ: cz,
        startRadius: 115,
        targetX: cx + (Math.random() - 0.5) * 45,
        targetZ: cz + (Math.random() - 0.5) * 45,
        targetRadius: 52,
        timer: 6,
        isShrinking: true,
        damagePerSec: 4,
      };
      spawnModeBots(11, 28, 72, true, false);
      this.totalPlayers = 12;
      this.showEventBanner('ZONE WARS — STORM CLOSING FAST!');
    } else if (mode === 'team_rumble') {
      this.grantStackedLoadout(999, true);
      this.storm = {
        phaseIndex: 1,
        currentX: cx,
        currentZ: cz,
        currentRadius: 195,
        startX: cx,
        startZ: cz,
        startRadius: 195,
        targetX: cx,
        targetZ: cz,
        targetRadius: 120,
        timer: 35,
        isShrinking: false,
        damagePerSec: 2,
      };
      spawnModeBots(19, 32, 92, true, true);
      this.totalPlayers = 20;
      this.showEventBanner('TEAM RUMBLE — FIRST TO 30 ELIMS!');
    } else if (mode === 'gun_game') {
      this.gunGameLevel = 0;
      this.equipGunGameWeapon(0);
      this.materials = { wood: 200, stone: 100, metal: 50 };
      this.pShield = 50;
      this.storm = {
        phaseIndex: 1,
        currentX: cx,
        currentZ: cz,
        currentRadius: 165,
        startX: cx,
        startZ: cz,
        startRadius: 165,
        targetX: cx,
        targetZ: cz,
        targetRadius: 95,
        timer: 40,
        isShrinking: false,
        damagePerSec: 2,
      };
      spawnModeBots(11, 24, 78, true, false);
      this.totalPlayers = 12;
      this.showEventBanner('GUN GAME — 12 WEAPON TIERS TO WIN!');
    } else {
      // Sandbox free-build mode
      this.grantStackedLoadout(999, true);
      this.totalPlayers = 1;
      this.showEventBanner('SANDBOX — [N] SPAWN BOT · [K] RESET BUILDS');
    }

    if (this.twoPlayerMode) {
      this.p2x = this.px + 4;
      this.p2z = this.pz;
      this.p2y = groundHeightAt(this.p2x, this.p2z, this.activeMapId);
      this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
      this.p2Rig.root.visible = true;
      this.positionExtraPlayersNear(this.px, this.pz, mode === 'sandbox' ? 999 : mode === 'team_rumble' ? 999 : 250);
    }

    this.updateCameraAspects();
    this.emitHudNow();
  }

  public exitSpectateToSummary(): void {
    this.spectatingActive = false;
    this.screen = 'gameover';
    document.body.dataset.state = 'gameover';
    this.updateCameraAspects();
    this.emitHudNow();
  }

  private cycleSpectateTarget(dir: number): void {
    const alive = this.bots.filter((b) => b.alive);
    if (alive.length === 0) return;
    this.spectateIndex = (this.spectateIndex + dir + alive.length) % alive.length;
    this.audio.playMenuClick();
  }

  /**
   * Used by `?autostart=1` or immediate jump-in so gameplay starts right outside Dusty Depot
   * with starter gear, test weapons nearby, and unarmed bots scavenging on the island.
   */
  private pickMatchMapId(): IslandMapId {
    const mapParam = new URLSearchParams(window.location.search).get('map');
    if (mapParam === 'canyon' || mapParam === 'classic' || mapParam === 'frostbite') return mapParam;
    if (this.settings.selectedMap && ['classic', 'canyon', 'frostbite'].includes(this.settings.selectedMap)) {
      return this.settings.selectedMap;
    }
    const pool: IslandMapId[] = ['classic', 'canyon', 'frostbite'];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  public startMatchDirectForPlayable(): void {
    const mode = this.settings.gameMode ?? this.activeGameMode;
    if (mode === 'arena_1v1') {
      this.setupArena1v1State();
      return;
    }
    if (mode === 'zone_wars' || mode === 'team_rumble' || mode === 'gun_game' || mode === 'sandbox') {
      this.setupSpecialIslandMode(mode);
      return;
    }
    this.switchIslandMap(this.pickMatchMapId());
    this.applyGameModeWorld('island');
    this.resetMatchWorld();
    this.screen = 'playing';
    document.body.dataset.state = 'playing';
    this.audio.setMusic('gameplay');

    // Spawn on open Dusty Depot south-west entrance facing Red, Blue & Gray warehouses (or ?poi= for direct inspection)
    const poiParam = new URLSearchParams(window.location.search).get('poi');
    if (poiParam === 'tilted_towers') {
      this.px = -200;
      this.pz = 14;
      this.pYaw = 0;
      this.pPitch = -0.14;
    } else if (poiParam === 'pleasant_house') {
      this.px = -232;
      this.pz = -227;
      this.pYaw = 0;
      this.pPitch = 0.04;
    } else if (poiParam === 'pleasant_interior') {
      this.px = -230.2;
      this.pz = -232.2;
      this.pYaw = 0.28;
      this.pPitch = 0.06;
    } else if (poiParam === 'canyon_overview') {
      this.px = -10;
      this.pz = 148;
      this.pYaw = 0.05;
      this.pPitch = -0.05;
    } else if (poiParam === 'sunburst') {
      this.px = -4;
      this.pz = -126;
      this.pYaw = 0;
      this.pPitch = 0.24;
    } else if (poiParam === 'oasis') {
      this.px = -128;
      this.pz = 42;
      this.pYaw = 1.25;
      this.pPitch = 0.02;
    } else if (poiParam === 'bridge') {
      this.px = -38;
      this.pz = 148;
      this.pYaw = 0.0;
      this.pPitch = 0.02;
    } else if (poiParam === 'vehicles') {
      this.px = 25;
      this.pz = 51.5;
      this.pYaw = 0.0;
      this.pPitch = 0.11;
    } else if (poiParam === 'chest') {
      this.px = 25;
      this.pz = 46;
      this.pYaw = 0;
      this.pPitch = 0.14;
      const cyChest = groundHeightAt(25, 43.2, this.activeMapId);
      const { group, lid } = createChestModel(this.textures);
      group.position.set(25, cyChest, 43.2);
      group.rotation.y = 0.35;
      this.worldScene.add(group);
      this.chests.push({
        id: 'chest_showcase',
        group,
        lid,
        x: 25,
        y: cyChest,
        z: 43.2,
        opened: false,
        openAnim: 0,
      });
    } else if (this.activeMapId === 'canyon') {
      this.px = 25;
      this.pz = 44;
      this.pYaw = 0;
      this.pPitch = 0.08;
    } else if (poiParam === 'frosty_peaks') {
      this.px = -18;
      this.pz = -126;
      this.pYaw = 0.08;
      this.pPitch = 0.16;
    } else if (poiParam === 'glacier_fort') {
      this.px = -170;
      this.pz = -12;
      this.pYaw = Math.PI / 2;
      this.pPitch = 0.14;
    } else if (poiParam === 'timber_pines') {
      this.px = 162;
      this.pz = -15;
      this.pYaw = -Math.PI / 2;
      this.pPitch = 0.10;
    } else if (poiParam === 'frozen_harbor') {
      this.px = -6;
      this.pz = 224;
      this.pYaw = Math.PI - 0.08;
      this.pPitch = -0.10;
    } else if (this.activeMapId === 'frostbite') {
      this.px = -18;
      this.pz = 28;
      this.pYaw = -0.18;
      this.pPitch = 0.10;
    } else {
      this.px = 34;
      this.pz = 32;
      this.pYaw = 0;
      this.pPitch = 0.08;
    }
    this.py = groundHeightAt(this.px, this.pz, this.activeMapId);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw + Math.PI;
    this.pGrounded = true;
    this.slots[1] = {
      uid: 'starter_pistol',
      kind: 'weapon',
      id: 'pistol',
      rarity: 'uncommon',
      ammoInMag: 16,
      count: 1,
    };
    this.activeSlot = 0;
    this.refreshHeldWeaponMesh();

    // Spawn showcase table of Mythic, Exotic & Shockwave items right in front of spawn in autostart mode
    const showcaseIds: WeaponId[] = [
      'shockwave_hammer',
      'infinity_blade',
      'shockwave_grenade',
      'midas_drum_gun',
      'boom_sniper',
      'the_dub',
      'chug_cannon',
      'icy_grappler',
    ];
    showcaseIds.forEach((wid, idx) => {
      const sx = this.activeMapId === 'frostbite' ? this.px - 10.5 + idx * 3.0 : 24 + idx * 2.8;
      const sz = this.activeMapId === 'frostbite' ? this.pz - 6.5 : 27;
      const def = WEAPON_DEFS[wid];
      const rar: Rarity = def.isBossOnly ? 'mythic' : def.isExotic ? 'exotic' : wid === 'shockwave_grenade' ? 'epic' : 'legendary';
      this.spawnPickup(sx, groundHeightAt(sx, sz, this.activeMapId), sz, 'weapon', {
        uid: `showcase_${wid}`,
        kind: 'weapon',
        id: wid,
        rarity: rar,
        ammoInMag: def.magSize,
        count: 1,
      });
    });

    if (this.twoPlayerMode) {
      const sameAreaOffset = poiParam || this.activeMapId === 'canyon';
      this.p2x = sameAreaOffset ? this.px + 2.6 : 38;
      this.p2z = sameAreaOffset ? this.pz : 32;
      this.p2y = groundHeightAt(this.p2x, this.p2z, this.activeMapId);
      this.p2Yaw = sameAreaOffset ? this.pYaw : 0;
      this.p2Pitch = 0.08;
      this.p2Grounded = true;
      this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
      this.p2Rig.root.rotation.y = this.p2Yaw + Math.PI;
      this.p2Rig.root.visible = true;
      this.p2Slots[1] = {
        uid: 'p2_starter_rpg',
        kind: 'weapon',
        id: 'rocket_launcher',
        rarity: 'epic',
        ammoInMag: 1,
        count: 1,
      };
      this.p2Slots[2] = {
        uid: 'p2_starter_flint',
        kind: 'weapon',
        id: 'flint_knock',
        rarity: 'uncommon',
        ammoInMag: 1,
        count: 1,
      };
      this.p2Ammo.rockets = 8;
      this.p2Ammo.heavy = 12;
      this.p2ActiveSlot = 1;
      this.refreshP2HeldWeaponMesh();
      this.positionExtraPlayersNear(this.px, this.pz, 90, true);
    }

    // Activate bots around the map unarmed (they will loot nearby floor drops & chests)
    for (const bot of this.bots) {
      bot.state = 'LOOTING';
      bot.y = groundHeightAt(bot.x, bot.z, this.activeMapId);
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.visible = true;
    }
    this.updateCameraAspects();
    this.emitHudNow();
  }

  public launchBattleBus(): void {
    if (this.screen !== 'waiting') return;
    this.screen = 'bus';
    this.busProgress = 0;
    this.busGroup.visible = true;
    this.playerRig.root.visible = false;
    this.p1OnBus = true;
    const fwd = _v1.subVectors(this.busEnd, this.busStart).normalize();
    this.pYaw = Math.atan2(-fwd.x, -fwd.z);
    this.pPitch = 0.22;
    if (this.twoPlayerMode) {
      this.p2Rig.root.visible = false;
      this.p2OnBus = true;
      this.p2Yaw = this.pYaw;
      this.p2Pitch = 0.22;
      const splitCount = this.getEffectiveSplitCount();
      for (const ep of this.extraPlayers) {
        if (ep.slotNum <= splitCount) {
          ep.rig.root.visible = false;
          ep.onBus = true;
          ep.yaw = this.pYaw;
          ep.pitch = 0.22;
        }
      }
    }
    for (const bot of this.bots) {
      bot.state = 'WAITING';
      bot.alive = true;
      bot.health = 100;
      bot.shield = 0;
      bot.weaponId = 'pickaxe';
      bot.rarity = 'common';
      bot.ammoInMag = 0;
      bot.reloadTimer = 0;
      bot.targetBotId = null;
      bot.rig.root.visible = false;
      bot.rig.glider.visible = false;
      bot.rig.glider.scale.setScalar(1);
      while (bot.rig.heldWeaponGroup.children.length > 0) {
        bot.rig.heldWeaponGroup.remove(bot.rig.heldWeaponGroup.children[0]);
      }
      bot.rig.heldWeaponGroup.add(createWeaponModel('pickaxe', 'common'));
      bot.rig.heldWeaponGroup.visible = true;
    }
    this.audio.setMusic('gameplay');
    this.updateCameraAspects();
    this.emitHudNow();
  }

  public jumpFromBus(): void {
    if (!this.p1OnBus && this.screen !== 'bus') return;
    this.p1OnBus = false;
    if (this.screen === 'bus') {
      this.screen = 'dropping';
    }
    this.playerRig.root.visible = true;
    this.px = this.busGroup.position.x;
    this.py = this.busGroup.position.y - 2.5;
    this.pz = this.busGroup.position.z;
    this.pvx = 0;
    this.pvy = -12;
    this.pvz = 0;
    this.pPitch = 0.55;
    this.pGrounded = false;
    this.isGliding = false;
    this.skydiveElapsed = 0;
    this.playerRig.glider.visible = false;
    this.playerRig.heldWeaponGroup.visible = false;
    this.audio.playJump();
    this.requestPointerLock();
    this.updateCameraAspects();
    this.emitHudNow();
  }

  private jumpP2FromBus(): void {
    if (!this.twoPlayerMode || !this.p2OnBus) return;
    this.p2OnBus = false;
    this.p2Dropping = true;
    this.p2Rig.root.visible = true;
    this.p2x = this.busGroup.position.x + 1.8;
    this.p2y = this.busGroup.position.y - 2.5;
    this.p2z = this.busGroup.position.z + 1.2;
    this.p2vx = 0;
    this.p2vy = -12;
    this.p2vz = 0;
    this.p2Pitch = 0.55;
    this.p2Grounded = false;
    this.p2IsGliding = false;
    this.p2SkydiveElapsed = 0;
    this.p2Rig.glider.visible = false;
    this.p2Rig.heldWeaponGroup.visible = false;
    if (this.screen === 'bus' && !this.p1OnBus) {
      this.screen = 'dropping';
    }
    this.audio.playJump();
    this.updateCameraAspects();
    this.emitHudNow();
  }

  public togglePause(): void {
    if (this.screen === 'playing' || this.screen === 'dropping' || this.screen === 'bus' || this.screen === 'waiting') {
      this.stopEmote();
      this.emoteWheelOpen = false;
      this.screenBeforePause = this.screen;
      this.screen = 'paused';
      document.body.dataset.state = 'paused';
      if (this.pointerLocked) this.lastPointerLockExitAt = performance.now();
      document.exitPointerLock?.();
      this.pointerLocked = false;
    this.keys.clear();
      this.mouseLeft = false;
      this.mouseRight = false;
      this.touchInput = emptyTouchInputState();
      this.touchJumpQueued = false;
      this.touchCrouchQueued = false;
      this.touchFireQueued = false;
      this.touchAimToggle = false;
      this.touchLookPendingYaw = 0;
      this.touchLookPendingPitch = 0;
      this.touchAutoShooting = false;
      this.emitHudNow();
    } else if (this.screen === 'paused') {
      this.resumeMatch();
    }
  }

  private screenBeforePause: GameScreen = 'playing';

  public resumeMatch(): void {
    if (this.screen !== 'paused') return;
    this.screen = this.screenBeforePause;
    document.body.dataset.state = 'playing';
    this.requestPointerLock();
    this.emitHudNow();
  }

  public setTouchActive(active: boolean, mobilePort = active): void {
    const prevMobile = this.isMobilePort;
    this.touchActive = active;
    this.isMobilePort = mobilePort || active;
    if (prevMobile !== this.isMobilePort || !this.renderBudget) {
      this.renderBudget = computeMobileRenderBudget(this.settings.quality, this.isMobilePort);
      if (this.renderer) {
        this.renderer.setPixelRatio(1);
        this.setupRenderTarget();
        this.applyQualityFog();
      }
    }
    if (this.isMobilePort && (this.twoPlayerMode || this.splitPlayerCount > 1 || this.settings.twoPlayerMode || (this.settings.splitPlayerCount ?? 1) > 1)) {
      this.twoPlayerMode = false;
      this.splitPlayerCount = 1;
      this.settings = { ...this.settings, splitPlayerCount: 1, twoPlayerMode: false };
      this.refreshLobbySquadVisuals();
      this.updateCameraAspects();
    }
    if (active && this.pointerLocked) {
      this.lastPointerLockExitAt = performance.now();
      document.exitPointerLock?.();
      this.pointerLocked = false;
    }
    if (!active) {
      this.touchInput = emptyTouchInputState();
      this.touchJumpQueued = false;
      this.touchCrouchQueued = false;
      this.touchFireQueued = false;
      this.touchAimToggle = false;
      this.touchLookPendingYaw = 0;
      this.touchLookPendingPitch = 0;
      this.touchAutoShooting = false;
    }
  }

  public setTouchInput(patch: Partial<TouchInputState>): void {
    if (patch.jumpHeld && !this.touchInput.jumpHeld) {
      this.touchJumpQueued = true;
      if (this.screen === 'waiting') {
        this.launchBattleBus();
      } else if (this.screen === 'bus' && this.p1OnBus) {
        this.jumpFromBus();
      } else if (this.screen === 'dropping') {
        const alt = Math.max(0, this.py - Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz, this.activeMapId)));
        if (this.isGliding || this.skydiveElapsed >= GLIDER_MIN_SKYDIVE_TIME || alt <= GLIDER_UNLOCK_ALTITUDE) {
          this.isGliding = !this.isGliding;
        }
      }
    }
    if (patch.crouchHeld && !this.touchInput.crouchHeld) {
      this.touchCrouchQueued = true;
    }
    if (patch.fireHeld && !this.touchInput.fireHeld) {
      this.stopEmote();
      this.touchFireQueued = true;
    }
    if (patch.interactHeld && !this.touchInput.interactHeld) {
      if (this.screen === 'playing' && !this.p1Downed) {
        this.tryInteract();
      }
    }
    Object.assign(this.touchInput, patch);
  }

  public applyTouchLookDelta(dx: number, dy: number): void {
    if (this.screen !== 'playing' && this.screen !== 'dropping' && this.screen !== 'bus') return;
    if (this.emoteWheelOpen) return;
    const { dYaw, dPitch } = computeTouchLookRotation(dx, dy, this.settings.sensitivity, this.isScopedNow());
    this.touchLookPendingYaw = THREE.MathUtils.clamp(this.touchLookPendingYaw + dYaw, -0.9, 0.9);
    this.touchLookPendingPitch = THREE.MathUtils.clamp(this.touchLookPendingPitch + dPitch, -0.65, 0.65);
  }

  public toggleTouchAim(force?: boolean): void {
    if (this.buildMode || this.p1Downed) {
      this.touchAimToggle = false;
    } else {
      this.touchAimToggle = force !== undefined ? force : !this.touchAimToggle;
    }
    this.emitHudNow();
  }

  public toggleBuildMode(): void {
    if (this.screen !== 'playing' || this.p1Downed) return;
    this.stopEmote();
    this.buildMode = !this.buildMode;
    if (!this.buildMode) this.buildPreviewInitialized = false;
    this.buildPreviewGroup.visible = this.buildMode;
    if (this.buildMode) this.touchAimToggle = false;
    this.isReloading = false;
    this.isUsingConsumable = false;
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  public triggerTouchReload(): void {
    if (this.screen !== 'playing' || this.p1Downed) return;
    if (this.buildMode) this.cycleMaterial();
    else this.tryStartReload();
  }

  public selectSlot(slotIdx: number): void {
    if (slotIdx < 0 || slotIdx > 5) return;
    this.stopEmote();
    this.buildMode = false;
    this.buildPreviewGroup.visible = false;
    this.isReloading = false;
    this.isUsingConsumable = false;
    this.fireCooldown = 0;
    this.burstRemaining = 0;
    this.activeSlot = slotIdx;
    this.refreshHeldWeaponMesh();
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  public selectBuildPiece(piece: BuildPieceType): void {
    if (!this.buildMode) {
      this.buildMode = true;
      this.touchAimToggle = false;
      this.isReloading = false;
      this.isUsingConsumable = false;
    }
    this.selectedBuildPiece = piece;
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  public cycleMaterial(): void {
    const order: MaterialType[] = ['wood', 'stone', 'metal'];
    this.selectedMaterial = order[(order.indexOf(this.selectedMaterial) + 1) % order.length];
    this.audio.playMenuClick();
    this.emitHudNow();
  }

  public requestPointerLock(): void {
    if (this.touchActive) return;
    if (this.screen === 'title' || this.screen === 'paused' || this.screen === 'gameover') return;
    if (document.pointerLockElement === this.renderer.domElement) return;
    // Browsers reject requestPointerLock immediately after Escape/exitPointerLock (~1.3s cooldown)
    if (performance.now() - this.lastPointerLockExitAt < 1400) return;
    try {
      const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          this.lastPointerLockExitAt = performance.now();
        });
      }
    } catch {
      // Ignore in headless environments
    }
  }

  private resetMatchWorld(): void {
    // Clear dynamic placed structures
    for (const s of this.placedStructures) {
      this.worldScene.remove(s.mesh);
      for (const cid of s.colliderIds) {
        this.removeColliderById(cid);
      }
    }
    this.placedStructures = [];

    // Clear chests, pickups, projectiles, tracers, supply drops, llamas, launch pads, forages, bots
    for (const c of this.chests) this.worldScene.remove(c.group);
    this.chests = [];
    for (const p of this.pickups) this.worldScene.remove(p.mesh);
    this.pickups = [];
    for (const pr of this.projectiles) {
      this.worldScene.remove(pr.mesh);
      if (pr.ringMesh) {
        this.worldScene.remove(pr.ringMesh);
        pr.ringMesh.geometry.dispose();
        (pr.ringMesh.material as THREE.Material).dispose();
      }
    }
    this.projectiles = [];
    for (const tr of this.tracers) this.worldScene.remove(tr.line);
    this.tracers = [];
    for (const sd of this.supplyDrops) this.worldScene.remove(sd.group);
    this.supplyDrops = [];
    for (const ll of this.llamas) this.worldScene.remove(ll.group);
    this.llamas = [];
    for (const lp of this.launchPads) this.worldScene.remove(lp.group);
    this.launchPads = [];
    for (const fg of this.forages) this.worldScene.remove(fg.group);
    this.forages = [];
    for (const v of this.vehicles) this.worldScene.remove(v.group);
    this.vehicles = [];
    this.activeVehicleId = null;
    this.p2ActiveVehicleId = null;
    this.p1RidingVehicleId = null;
    this.p2RidingVehicleId = null;
    this.vehicleRamCooldowns.clear();
    this.audio.setVehicleAudioState(false);
    this.clearGrapple(false);
    this.clearGrapple(true);
    this.pActionAnim = null;
    this.pPendingHammerSlam = 0;
    this.pIcySlideTimer = 0;
    this.pFovKick = 0;
    this.pStamina = STAMINA_MAX;
    this.pStaminaRegenDelay = 0;
    this.pSprintExhausted = false;
    this.pIsTacticalSprinting = false;
    this.pSlide = { active: false, dirX: 0, dirZ: -1, speed: 0, timer: 0, slopeGrade: 0 };
    this.pSlideJumpActive = false;
    this.pMantle = null;
    this.pMantleCooldown = 0;
    this.pPrevCrouchKeyHeld = false;
    this.touchInput = emptyTouchInputState();
    this.touchJumpQueued = false;
    this.touchCrouchQueued = false;
    this.touchFireQueued = false;
    this.touchAimToggle = false;
    this.touchLookPendingYaw = 0;
    this.touchLookPendingPitch = 0;
    this.touchAutoShooting = false;
    this.pTurnLean = 0;
    this.pCamEyeH = 1.56;
    this.pCamRoll = 0;
    this.pCamBobPhase = 0;
    this.pCamLandDip = 0;
    this.pDustAccum = 0;
    this.p2ActionAnim = null;
    this.p2PendingHammerSlam = 0;
    this.p2IcySlideTimer = 0;
    this.p2Stamina = STAMINA_MAX;
    this.p2StaminaRegenDelay = 0;
    this.p2SprintExhausted = false;
    this.p2IsTacticalSprinting = false;
    this.p2Slide = { active: false, dirX: 0, dirZ: -1, speed: 0, timer: 0, slopeGrade: 0 };
    this.p2SlideJumpActive = false;
    this.p2Mantle = null;
    this.p2MantleCooldown = 0;
    this.p2PrevCrouchKeyHeld = false;
    this.p2TurnLean = 0;
    this.p2CamEyeH = 1.56;
    this.p2CamRoll = 0;
    this.p2CamBobPhase = 0;
    this.p2CamLandDip = 0;
    this.p2DustAccum = 0;
    this.pRecoilPitch = 0;
    this.pRecoilYaw = 0;
    this.p2RecoilPitch = 0;
    this.p2RecoilYaw = 0;
    for (const dr of this.eliminationDrones) this.worldScene.remove(dr.group);
    this.eliminationDrones = [];
    for (const b of this.bots) this.worldScene.remove(b.rig.root);
    this.bots = [];
    for (const r of this.shockwaveRings) this.worldScene.remove(r.mesh);
    this.shockwaveRings = [];
    for (const d of this.shockwaveDomes) this.worldScene.remove(d.mesh);
    this.shockwaveDomes = [];
    if (this.vaultDoor) {
      this.worldScene.remove(this.vaultDoor.group);
      this.removeColliderById(this.vaultDoor.colliderId);
      this.vaultDoor = null;
    }
    if (this.vaultKeycardDrop) {
      this.worldScene.remove(this.vaultKeycardDrop.mesh);
      this.vaultKeycardDrop = null;
    }
    this.p1HasKeycard = false;
    this.p2HasKeycard = false;
    this.bossBotId = null;

    // Reset harvestables
    for (const h of this.builtWorld.harvestables) {
      h.destroyed = false;
      h.hp = h.maxHp;
      h.mesh.visible = true;
      h.mesh.scale.setScalar(1);
    }

    // Reset Player 1 state
    this.pHealth = 100;
    this.pShield = 0;
    this.pAlive = true;
    this.p1Downed = false;
    this.p1BleedOut = 0;
    this.p1ReviveProgress = 0;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pGrounded = true;
    this.pShootTimer = 0;
    this.pBoogieTimer = 0;
    this.pFallImmune = false;
    this.pRidingRocketId = null;
    this.p1OnBus = false;
    this.isGliding = false;
    this.skydiveElapsed = 0;
    this.playerRig.updateGlider(this.settings.selectedGlider ?? 'default');
    this.playerRig.root.visible = true;
    this.playerRig.root.scale.setScalar(1);
    this.playerRig.glider.visible = false;
    this.playerRig.poseInitialized = false;
    this.playerRig.gaitPhase = 0;

    // Reset Player 2 Split-Screen state
    this.p2Alive = this.twoPlayerMode;
    this.p2Downed = false;
    this.p2BleedOut = 0;
    this.p2ReviveProgress = 0;
    this.p2Health = 100;
    this.p2Shield = 0;
    this.p2vx = 0;
    this.p2vy = 0;
    this.p2vz = 0;
    this.p2Grounded = true;
    this.p2ShootTimer = 0;
    this.p2BoogieTimer = 0;
    this.p2FallImmune = false;
    this.p2RidingRocketId = null;
    this.p2OnBus = false;
    this.p2Dropping = false;
    this.p2IsGliding = false;
    this.p2SkydiveElapsed = 0;
    this.p2Slots = [
      { uid: 'p2_pickaxe', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
      null,
      null,
      null,
      null,
      null,
    ];
    this.p2ActiveSlot = 0;
    this.p2ActiveEmote = null;
    this.p2EmoteIndex = 0;
    this.p2Ammo = { light: 36, medium: 30, shells: 10, heavy: 6, rockets: 2 };
    this.p2Materials = { wood: 90, stone: 30, metal: 20 };
    this.p2BuildMode = false;
    this.p2BuildPreviewInitialized = false;
    this.p2BuildPreviewGroup.visible = false;
    this.p2BuildCooldown = 0;
    this.p2IsReloading = false;
    this.p2ReloadTimer = 0;
    this.p2IsUsingConsumable = false;
    this.p2ConsumableTimer = 0;
    this.p2FireCooldown = 0;
    this.p2Eliminations = 0;
    this.p2HitmarkerTimer = 0;
    this.p2DamageFlashTimer = 0;
    this.p2HitFlashTimer = 0;
    this.p2LandTimer = 0;
    this.p2StormDamageAccum = 0;
    this.p2Rig.root.visible = this.twoPlayerMode;
    this.p2Rig.root.scale.setScalar(1);
    this.p2Rig.glider.visible = false;
    this.p2Rig.poseInitialized = false;
    this.p2Rig.gaitPhase = 0;
    this.refreshP2HeldWeaponMesh();
    this.resetExtraPlayersState();

    this.busProgress = 0;
    this.busGroup.visible = false;
    this.keys.clear();
    this.justPressed.clear();
    this.mouseLeft = false;
    this.mouseLeftJustPressed = false;
    this.mouseRight = false;
    this.slots = [
      { uid: 'pickaxe', kind: 'weapon', id: 'pickaxe', rarity: 'common', ammoInMag: 0, count: 1 },
      null,
      null,
      null,
      null,
      null,
    ];
    this.activeSlot = 0;
    this.ammo = { light: 36, medium: 30, shells: 10, heavy: 6, rockets: 2 };
    this.materials = { wood: 90, stone: 30, metal: 20 };
    this.buildMode = false;
    this.buildCooldown = 0;
    this.buildPreviewInitialized = false;
    this.buildPreviewGroup.visible = false;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isUsingConsumable = false;
    this.consumableTimer = 0;
    this.fireCooldown = 0;
    this.burstRemaining = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerElim = false;
    this.damageDirections = [];
    this.p1RebootCard = null;
    this.p2RebootCard = null;
    this.p1RebootHold = 0;
    this.p2RebootHold = 0;
    this.rebootsDone = 0;
    this.teamBlueScore = 0;
    this.teamRedScore = 0;
    this.pRespawnTimer = 0;
    this.gunGameLevel = 0;
    this.spectatingActive = false;
    this.spectateIndex = 0;
    this.battlePassSummary = null;
    this.progressionRecordedForMatch = false;
    this.spawnRebootVans();
    this.hitmarkerShieldBreak = false;
    this.editPrompt = null;
    this.autoMatNotice = null;
    this.autoMatNoticeTimer = 0;
    this.damageFlashTimer = 0;
    this.pHitFlashTimer = 0;
    this.screenHitstop = 0;
    this.cameraTrauma = 0;
    this.muzzleTimer = 0;
    this.muzzleMesh.visible = false;
    this.targetDurability = null;
    this.weakPoint.active = false;
    this.matchTime = 0;
    this.eliminations = 0;
    this.victory = false;
    this.placement = 1;
    this.deathBeamTimer = 0;
    this.victoryConfettiTimer = 0;
    this.eliminatedBy = '';
    this.damageDealt = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.headshots = 0;
    this.structuresBuilt = 0;
    this.chestsOpened = 0;
    this.materialsGathered = 0;
    this.killFeed = [];
    this.damageNumbers = [];
    this.killBannerText = null;
    this.killBannerTimer = 0;
    this.eventBannerText = null;
    this.eventBannerTimer = 0;
    this.supplyDropTimer = 20;

    // Fully reset Storm state AND 3D storm cylinder mesh
    this.storm = createInitialStorm();
    this.prevStormShrinking = false;
    this.stormDamageAccum = 0;
    this.stormMesh.position.set(this.storm.currentX, -12, this.storm.currentZ);
    this.stormMesh.scale.set(this.storm.currentRadius, 240, this.storm.currentRadius);

    // Clear pooled particles
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    this.refreshHeldWeaponMesh();
    animateCharacterRig(this.playerRig, 'idle', 0, 0, true);
    animateCharacterRig(this.p2Rig, 'idle', 0, 0, true);

    // Spawn Chests
    this.builtWorld.chestSpawns.forEach((sp, idx) => {
      const { group, lid } = createChestModel(this.textures);
      group.position.set(sp.x, sp.y, sp.z);
      group.rotation.y = sp.rotY;
      this.worldScene.add(group);
      this.chests.push({
        id: `chest_${idx}`,
        group,
        lid,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        opened: false,
        openAnim: 0,
      });
    });

    // Spawn 3 Loot Llamas
    this.builtWorld.llamaSpawns.forEach((sp, idx) => {
      const group = createLlamaModel();
      group.position.set(sp.x, sp.y, sp.z);
      group.rotation.y = idx * 2.1;
      this.worldScene.add(group);
      this.llamas.push({ id: `llama_${idx}`, group, x: sp.x, y: sp.y, z: sp.z, opened: false });
    });

    // Spawn Launch Pads
    this.builtWorld.launchPadSpawns.forEach((sp) => {
      const group = createLaunchPadModel();
      group.position.set(sp.x, sp.y, sp.z);
      this.worldScene.add(group);
      this.launchPads.push({ group, x: sp.x, y: sp.y, z: sp.z, cooldown: 0, bounceAnim: 0 });
    });

    // Spawn Forageable Shield Mushrooms & Apples
    this.builtWorld.forageSpawns.forEach((sp) => {
      const group = createForageModel(sp.kind);
      group.position.set(sp.x, sp.y, sp.z);
      this.worldScene.add(group);
      this.forages.push({ group, x: sp.x, y: sp.y, z: sp.z, kind: sp.kind, collected: false });
    });

    // Spawn drivable GLB Vehicles (Canyon Island exclusive)
    if (this.builtWorld.vehicleSpawns && this.builtWorld.vehicleSpawns.length > 0) {
      loadVehicleTemplate('pickup');
      loadVehicleTemplate('motorcycle');
      this.builtWorld.vehicleSpawns.forEach((sp, idx) => {
        const group = createVehicleInstance(sp.kind);
        group.position.set(sp.x, sp.y, sp.z);
        group.rotation.y = sp.rotY;
        this.worldScene.add(group);
        const spec = VEHICLE_SPECS[sp.kind];
        this.vehicles.push({
          id: `veh_${idx}`,
          kind: sp.kind,
          group,
          x: sp.x,
          y: sp.y,
          z: sp.z,
          vy: 0,
          yaw: sp.rotY,
          pitch: 0,
          roll: 0,
          speed: 0,
          grounded: true,
          boosting: false,
          airTime: 0,
          flipAccum: 0,
          rollAccum: 0,
          stuntFlips: 0,
          stuntRolls: 0,
          lastFlipDir: null,
          suspensionY: 0,
          suspensionVel: 0,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          prevX: sp.x,
          prevY: sp.y,
          prevZ: sp.z,
          prevYaw: sp.rotY,
          prevPitch: 0,
          prevRoll: 0,
          prevSpeed: 0,
          prevSuspensionY: 0,
        });
      });
    }

    // Spawn sparser Floor Loot across island (fewer natural weapons, zero floor legendaries)
    const floorConsumables: ConsumableId[] = ['small_shield', 'big_shield', 'medkit', 'bandages', 'slurp_juice', 'flopper'];
    const floorAmmoTypes: (keyof AmmoCounts)[] = ['light', 'medium', 'shells', 'heavy'];
    this.builtWorld.lootSpawns.forEach((sp, i) => {
      if (!shouldSpawnNaturalFloorDrop()) return;
      const cat = rollNaturalFloorLootCategory();
      if (cat === 'consumable') {
        const cid = Math.random() < 0.03 ? 'chug_jug' : floorConsumables[i % floorConsumables.length];
        this.spawnPickup(sp.x, sp.y, sp.z, 'consumable', {
          uid: `loot_${++this.pickupSeq}`,
          kind: 'consumable',
          id: cid,
          rarity:
            cid === 'chug_jug'
              ? 'legendary'
              : cid === 'slurp_juice'
                ? 'epic'
                : cid === 'big_shield' || cid === 'medkit' || cid === 'flopper'
                  ? 'rare'
                  : 'uncommon',
          ammoInMag: 0,
          count: cid === 'small_shield' ? 2 : cid === 'bandages' ? 5 : 1,
        });
      } else if (cat === 'ammo') {
        const at = floorAmmoTypes[i % floorAmmoTypes.length];
        const amt = at === 'light' ? 18 : at === 'medium' ? 16 : at === 'shells' ? 6 : 4;
        this.spawnPickup(sp.x, sp.y, sp.z, 'ammo', undefined, {
          ammoType: at,
          ammoAmount: amt,
        });
      } else {
        const wid = rollFloorWeaponId();
        const rarity = rollFloorWeaponRarity();
        const def = WEAPON_DEFS[wid];
        this.spawnPickup(sp.x, sp.y, sp.z, 'weapon', {
          uid: `loot_${++this.pickupSeq}`,
          kind: 'weapon',
          id: wid,
          rarity,
          ammoInMag: def.magSize,
          count: 1,
        });
      }
    });

    // Spawn AI Opponents so total Island match size is always 42 players (41 bots solo, 40 bots in 2P)
    // Shuffle POIs evenly across the entire map so bots drop independently everywhere instead of following the player!
    this.totalPlayers = 42;
    const splitCount = this.getEffectiveSplitCount();
    const botCount = Math.max(38, 42 - splitCount);
    const activePois = getIslandPois(this.activeMapId);
    const archetypes: Array<NonNullable<BotActor['archetype']>> = [
      'rusher',
      'builder',
      'sniper',
      'looter',
      'flanker',
      'survivor',
    ];
    const shuffledPoiPool: number[] = [];
    for (let i = 0; i < botCount; i++) shuffledPoiPool.push(i % activePois.length);
    for (let i = shuffledPoiPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffledPoiPool[i];
      shuffledPoiPool[i] = shuffledPoiPool[j];
      shuffledPoiPool[j] = tmp;
    }

    for (let i = 0; i < botCount; i++) {
      const poiIdx = shuffledPoiPool[i];
      const poi = activePois[poiIdx];
      const angle = Math.random() * Math.PI * 2;
      const dist = 12 + Math.random() * 34;
      const bx = poi.x + Math.cos(angle) * dist;
      const bz = poi.z + Math.sin(angle) * dist;
      const by = Math.max(WATER_LEVEL + 0.5, groundHeightAt(bx, bz, this.activeMapId));
      const skin = SKINS[i % SKINS.length].id;
      const rig = createCharacterRig(skin, this.textures);
      rig.root.position.set(bx, by, bz);
      rig.root.visible = false;
      const wMesh = createWeaponModel('pickaxe', 'common');
      rig.heldWeaponGroup.add(wMesh);
      this.worldScene.add(rig.root);

      const arch = archetypes[(i + Math.floor(Math.random() * 2)) % archetypes.length];
      // Independent randomized jump progress across the full bus route [0.05..0.88]
      const baseDropT = computeBotDropProgress(i, botCount);
      const dropT = THREE.MathUtils.clamp(baseDropT + (Math.random() - 0.5) * 0.22, 0.04, 0.88);
      this.bots.push({
        id: `bot_${i}`,
        name: BOT_NAMES[i % BOT_NAMES.length],
        skinId: skin,
        rig,
        x: bx,
        y: by,
        z: bz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: angle,
        health: 100,
        maxHealth: 100,
        shield: 0,
        maxShield: 100,
        alive: true,
        grounded: true,
        state: 'WAITING',
        animState: 'idle',
        weaponId: 'pickaxe',
        rarity: 'common',
        ammoInMag: 0,
        reloadTimer: 0,
        fireCooldown: 0.4 + Math.random() * 0.6,
        decisionTimer: Math.random() * 1.2,
        targetX: bx,
        targetZ: bz,
        targetBotId: null,
        accuracy: arch === 'sniper' ? 0.68 + Math.random() * 0.16 : 0.45 + (i % 4) * 0.09,
        aggression: arch === 'rusher' ? 0.92 : arch === 'survivor' ? 0.42 : 0.55 + (i % 4) * 0.1,
        strafeDir: i % 2 === 0 ? 1 : -1,
        koTimer: 0,
        hitFlashTimer: 0,
        shootTimer: 0,
        boogieTimer: 0,
        buildCooldown: 0,
        aiTickOffset: i % 3,
        dropAtBusProgress: dropT,
        targetPoiIdx: poiIdx,
        archetype: arch,
        healTimer: 0,
        mats: arch === 'builder' ? 120 : 60,
      });
    }
    this.spawnBossAndVault();
  }

  private spawnBossAndVault(): void {
    if (this.activeGameMode === 'arena_1v1') return;
    const spot = BOSS_VAULT_SPOTS[this.activeMapId];
    const vy = Math.max(WATER_LEVEL + 0.1, groundHeightAt(spot.vaultX, spot.vaultZ, this.activeMapId));
    const vaultGroup = new THREE.Group();
    vaultGroup.position.set(spot.vaultX, vy, spot.vaultZ);
    vaultGroup.rotation.y = spot.vaultRotY;

    const frameMat = new THREE.MeshLambertMaterial({ color: 0x334155, flatShading: true });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xfacc15, flatShading: true });
    const doorMat = new THREE.MeshLambertMaterial({ color: 0x475569, flatShading: true });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    // Bunker housing walls surrounding vault alcove
    const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.8, 0.7), frameMat);
    back.position.set(0, 2.4, -3.2);
    vaultGroup.add(back);
    for (const sx of [-3.3, 3.3]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.8, 6.8), frameMat);
      side.position.set(sx, 2.4, -0.1);
      vaultGroup.add(side);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.65, 7.0), frameMat);
    roof.position.set(0, 4.85, -0.1);
    vaultGroup.add(roof);
    const header = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 0.8), trimMat);
    header.position.set(0, 4.35, 3.15);
    vaultGroup.add(header);

    // Heavy sliding circular-wheel steel vault door
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.1, 0.55), doorMat);
    doorMesh.position.set(0, 2.05, 3.1);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.12, 6, 12), trimMat);
    wheel.position.set(0, 0.1, 0.34);
    doorMesh.add(wheel);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.25), lampMat);
    lamp.position.set(2.85, 1.55, 3.32);
    vaultGroup.add(lamp);
    vaultGroup.add(doorMesh);

    this.worldScene.add(vaultGroup);
    const cid = `vault_door_${this.activeMapId}`;
    this.builtWorld.colliders.push({
      id: cid,
      minX: spot.vaultX - 3.0,
      maxX: spot.vaultX + 3.0,
      minY: vy,
      maxY: vy + 4.2,
      minZ: spot.vaultZ - 3.0,
      maxZ: spot.vaultZ + 3.0,
    });
    this.vaultDoor = {
      group: vaultGroup,
      doorMesh,
      lampMat,
      x: spot.vaultX,
      y: vy,
      z: spot.vaultZ,
      rotY: spot.vaultRotY,
      opened: false,
      openAnim: 0,
      colliderId: cid,
    };

    // Spawn the named Mythic Boss guarding the Vault
    const bx = spot.bossX;
    const bz = spot.bossZ;
    const by = Math.max(WATER_LEVEL + 0.15, groundHeightAt(bx, bz, this.activeMapId));
    const bossRig = createCharacterRig(spot.bossSkin, this.textures);
    bossRig.root.position.set(bx, by, bz);
    bossRig.root.scale.setScalar(1.12);
    bossRig.heldWeaponGroup.add(createWeaponModel(spot.bossWeapon, 'mythic'));
    bossRig.heldWeaponGroup.visible = true;
    this.worldScene.add(bossRig.root);

    // Floating golden crown/HP badge sprite above Boss
    const badgeCv = document.createElement('canvas');
    badgeCv.width = 160;
    badgeCv.height = 44;
    const bctx = badgeCv.getContext('2d')!;
    bctx.fillStyle = 'rgba(11, 25, 54, 0.85)';
    bctx.fillRect(4, 4, 152, 36);
    bctx.strokeStyle = '#fde047';
    bctx.lineWidth = 3;
    bctx.strokeRect(4, 4, 152, 36);
    bctx.fillStyle = '#fde047';
    bctx.font = 'bold 14px monospace';
    bctx.textAlign = 'center';
    bctx.fillText(`★ ${spot.bossName}`, 80, 26);
    const badgeTex = new THREE.CanvasTexture(badgeCv);
    badgeTex.magFilter = THREE.NearestFilter;
    const badgeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
    );
    badgeSprite.position.set(0, 2.75, 0);
    badgeSprite.scale.set(2.4, 0.66, 1);
    bossRig.root.add(badgeSprite);

    this.bossBotId = `boss_${this.activeMapId}`;
    this.bots.push({
      id: this.bossBotId,
      name: spot.bossName,
      skinId: spot.bossSkin,
      rig: bossRig,
      x: bx,
      y: by,
      z: bz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      health: 260,
      maxHealth: 260,
      shield: 140,
      maxShield: 140,
      alive: true,
      grounded: true,
      state: 'LOOTING',
      animState: 'idle',
      weaponId: spot.bossWeapon,
      rarity: 'mythic',
      ammoInMag: WEAPON_DEFS[spot.bossWeapon].magSize,
      reloadTimer: 0,
      fireCooldown: 0.4,
      decisionTimer: 0.5,
      targetX: bx,
      targetZ: bz,
      targetBotId: null,
      accuracy: 0.62,
      aggression: 0.95,
      strafeDir: 1,
      koTimer: 0,
      hitFlashTimer: 0,
      shootTimer: 0,
      boogieTimer: 0,
      buildCooldown: 99,
      aiTickOffset: 0,
      dropAtBusProgress: 0,
      targetPoiIdx: 0,
      archetype: 'rusher',
      healTimer: 0,
      mats: 0,
      isBoss: true,
      bossBadge: badgeSprite,
    });
  }

  private spawnShockwaveRing(x: number, y: number, z: number, colorHex: number, maxScale = 10.5): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.14, 6, 20), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y + 0.35, z);
    ring.scale.setScalar(0.5);
    this.worldScene.add(ring);
    this.shockwaveRings.push({ mesh: ring, age: 0, maxAge: 0.42, maxScale });
  }

  private spawnShockwaveDome(x: number, y: number, z: number, colorHex: number, maxScale = 9.0, maxAge = 0.34): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mat);
    dome.position.set(x, y + 0.65, z);
    dome.scale.setScalar(0.6);
    this.worldScene.add(dome);
    this.shockwaveDomes.push({ mesh: dome, age: 0, maxAge, maxScale });
  }

  private spawnVaultKeycard(x: number, y: number, z: number): void {
    if (this.vaultKeycardDrop) this.worldScene.remove(this.vaultKeycardDrop.mesh);
    const g = new THREE.Group();
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.36, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    card.position.y = 0.72;
    g.add(card);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    stripe.position.y = 0.8;
    g.add(stripe);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.38, 12, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 6.0;
    g.add(beam);
    g.position.set(x, y, z);
    this.worldScene.add(g);
    this.vaultKeycardDrop = { mesh: g, x, y, z, active: true, collected: false };
  }

  private openVaultDoor(): void {
    if (!this.vaultDoor || this.vaultDoor.opened) return;
    this.vaultDoor.opened = true;
    this.vaultDoor.lampMat.color.setHex(0x22c55e);
    this.removeColliderById(this.vaultDoor.colliderId);
    this.audio.playChestOpen();
    this.showEventBanner('VAULT UNLOCKED! CLAIM THE EXOTIC LOOT!');
    const { x, y, z } = this.vaultDoor;
    this.spawnParticles(x, y + 1.8, z + 1.6, 0x00e5ff, 26);
    const ex1 = EXOTIC_WEAPON_IDS[Math.floor(Math.random() * EXOTIC_WEAPON_IDS.length)];
    const ex2 = EXOTIC_WEAPON_IDS[(EXOTIC_WEAPON_IDS.indexOf(ex1) + 2) % EXOTIC_WEAPON_IDS.length];
    const drops: Array<{ kind: 'weapon' | 'consumable'; id: WeaponId | ConsumableId; rarity: Rarity; ox: number; oz: number }> = [
      { kind: 'weapon', id: ex1, rarity: 'exotic', ox: -1.8, oz: -0.8 },
      { kind: 'weapon', id: ex2, rarity: 'exotic', ox: 0.0, oz: -0.8 },
      { kind: 'weapon', id: 'heavy_sniper', rarity: 'legendary', ox: 1.8, oz: -0.8 },
      { kind: 'consumable', id: 'chug_jug', rarity: 'legendary', ox: 0.0, oz: 0.6 },
    ];
    for (const d of drops) {
      if (d.kind === 'weapon') {
        const wid = d.id as WeaponId;
        this.spawnPickup(x + d.ox, y + 0.15, z + d.oz, 'weapon', {
          uid: `vault_${wid}_${Date.now()}_${Math.random()}`,
          kind: 'weapon',
          id: wid,
          rarity: d.rarity,
          ammoInMag: WEAPON_DEFS[wid].magSize,
          count: 1,
        });
      } else {
        const cid = d.id as ConsumableId;
        this.spawnPickup(x + d.ox, y + 0.15, z + d.oz, 'consumable', {
          uid: `vault_${cid}_${Date.now()}_${Math.random()}`,
          kind: 'consumable',
          id: cid,
          rarity: d.rarity,
          ammoInMag: 0,
          count: 1,
        });
      }
    }
  }

  private removeColliderById(id: string): void {
    const idx = this.builtWorld.colliders.findIndex((c) => c.id === id);
    if (idx !== -1) this.builtWorld.colliders.splice(idx, 1);
  }

  private refreshHeldWeaponMesh(): void {
    while (this.playerRig.heldWeaponGroup.children.length > 0) {
      this.playerRig.heldWeaponGroup.remove(this.playerRig.heldWeaponGroup.children[0]);
    }
    const item = this.slots[this.activeSlot];
    if (!item) return;
    if (item.kind === 'weapon') {
      this.playerRig.heldWeaponGroup.add(
        createWeaponModel(
          item.id as WeaponId,
          item.rarity,
          item.id === 'pickaxe' ? (this.settings.selectedPickaxe ?? 'default') : 'default'
        )
      );
    } else {
      this.playerRig.heldWeaponGroup.add(createConsumableModel(item.id as ConsumableId));
    }
  }

  private refreshP2HeldWeaponMesh(): void {
    while (this.p2Rig.heldWeaponGroup.children.length > 0) {
      this.p2Rig.heldWeaponGroup.remove(this.p2Rig.heldWeaponGroup.children[0]);
    }
    const item = this.p2Slots[this.p2ActiveSlot];
    if (!item) return;
    if (item.kind === 'weapon') {
      this.p2Rig.heldWeaponGroup.add(
        createWeaponModel(
          item.id as WeaponId,
          item.rarity,
          item.id === 'pickaxe' ? (this.settings.selectedPickaxe ?? 'default') : 'default'
        )
      );
    } else {
      this.p2Rig.heldWeaponGroup.add(createConsumableModel(item.id as ConsumableId));
    }
  }

  private spawnPickup(
    x: number,
    y: number,
    z: number,
    kind: LootPickup['kind'],
    item?: InventoryItem,
    extra?: { ammoType?: keyof AmmoCounts; ammoAmount?: number; materialType?: MaterialType; materialAmount?: number }
  ): void {
    const g = new THREE.Group();
    const gy = Math.max(y, this.terrainHeightAt(x, z)) + 0.46;
    g.position.set(x, gy, z);

    let colorHex = '#22c55e';
    let spriteTex: THREE.CanvasTexture;
    let spriteScale = 0.85;

    if (item) {
      colorHex = RARITY_COLORS[item.rarity];
      spriteTex = getItemSpriteTexture(item.kind, item.id, item.rarity);
      spriteScale = item.kind === 'weapon' ? 0.96 : 0.78;
    } else if (kind === 'material') {
      const matType = extra?.materialType ?? 'wood';
      colorHex = matType === 'metal' ? '#94a3b8' : matType === 'stone' ? '#a8a29e' : '#d97706';
      spriteTex = getItemSpriteTexture('material', matType);
      spriteScale = 0.72;
    } else {
      colorHex = '#facc15';
      spriteTex = getItemSpriteTexture('ammo', extra?.ammoType ?? 'medium');
      spriteScale = 0.66;
    }

    // 4-point PS1 rarity starburst halo behind sprite (Screenshots 2 & 4)
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getRarityGlowTexture(colorHex),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    glowSprite.scale.set(spriteScale * 1.65, spriteScale * 1.65, 1);
    glowSprite.position.y = 0.08;
    glowSprite.renderOrder = 1;
    g.add(glowSprite);

    // Camera-facing 2D pixel sprite
    const itemSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: spriteTex,
        transparent: true,
      })
    );
    itemSprite.scale.set(spriteScale, spriteScale, 1);
    itemSprite.position.y = 0.08;
    itemSprite.renderOrder = 2;
    g.add(itemSprite);

    // Subtle ground rarity ring (brighter for Mythic/Exotic!)
    const isMythicDrop = item?.rarity === 'mythic';
    const isExoticDrop = item?.rarity === 'exotic';
    const ring = new THREE.Mesh(
      this.rarityRingGeo,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: isMythicDrop || isExoticDrop ? 0.85 : 0.45,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.4;
    if (isMythicDrop || isExoticDrop) ring.scale.setScalar(1.35);
    g.add(ring);

    // Tall vertical light beam for ultra-rare Mythic (gold) and Exotic (cyan) drops
    if (isMythicDrop || isExoticDrop) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.36, isMythicDrop ? 16 : 12, 6, 1, true),
        new THREE.MeshBasicMaterial({
          color: isMythicDrop ? 0xfde047 : 0x00e5ff,
          transparent: true,
          opacity: isMythicDrop ? 0.38 : 0.3,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.y = isMythicDrop ? 7.6 : 5.6;
      g.add(beam);
    }

    this.worldScene.add(g);
    this.pickups.push({
      id: `p_${++this.pickupSeq}`,
      mesh: g,
      kind,
      item,
      ammoType: extra?.ammoType,
      ammoAmount: extra?.ammoAmount,
      materialType: extra?.materialType,
      materialAmount: extra?.materialAmount,
      x,
      y: gy,
      z,
      collected: false,
    });
  }

  public isArrowLeftPressed(): boolean {
    return (
      this.keys.has('ArrowLeft') ||
      this.keys.has('Left') ||
      this.keys.has('Key_37') ||
      this.keys.has('Numpad4') ||
      this.keys.has('code:ArrowLeft') ||
      this.keys.has('key:ArrowLeft')
    );
  }

  public isArrowRightPressed(): boolean {
    return (
      this.keys.has('ArrowRight') ||
      this.keys.has('Right') ||
      this.keys.has('Key_39') ||
      this.keys.has('Numpad6') ||
      this.keys.has('code:ArrowRight') ||
      this.keys.has('key:ArrowRight')
    );
  }

  public isArrowUpPressed(): boolean {
    return (
      this.keys.has('ArrowUp') ||
      this.keys.has('Up') ||
      this.keys.has('Key_38') ||
      this.keys.has('Numpad8') ||
      this.keys.has('code:ArrowUp') ||
      this.keys.has('key:ArrowUp')
    );
  }

  public isArrowDownPressed(): boolean {
    return (
      this.keys.has('ArrowDown') ||
      this.keys.has('Down') ||
      this.keys.has('Key_40') ||
      this.keys.has('Numpad2') ||
      this.keys.has('code:ArrowDown') ||
      this.keys.has('key:ArrowDown')
    );
  }

  public isKeyJPressed(): boolean {
    return this.keys.has('KeyJ') || this.keys.has('j') || this.keys.has('J') || this.keys.has('key:j') || this.keys.has('key:J');
  }

  public isKeyLPressed(): boolean {
    return this.keys.has('KeyL') || this.keys.has('l') || this.keys.has('L') || this.keys.has('key:l') || this.keys.has('key:L');
  }

  public isKeyIPressed(): boolean {
    return this.keys.has('KeyI') || this.keys.has('i') || this.keys.has('I') || this.keys.has('key:i') || this.keys.has('key:I');
  }

  public isKeyKPressed(): boolean {
    return this.keys.has('KeyK') || this.keys.has('k') || this.keys.has('K') || this.keys.has('key:k') || this.keys.has('key:K');
  }

  private bindInputListeners(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { capture: true });
    window.addEventListener('keyup', this.handleKeyUp, { capture: true });
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('pointerdown', this.handleLobbyPointerDown);
    window.addEventListener('pointermove', this.handleLobbyPointerMove);
    window.addEventListener('pointerup', this.handleLobbyPointerUp);
    window.addEventListener('pointercancel', this.handleLobbyPointerUp);
    window.addEventListener('dblclick', this.handleLobbyDblClick);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
  }

  private unbindInputListeners(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown, { capture: true } as EventListenerOptions);
    window.removeEventListener('keyup', this.handleKeyUp, { capture: true } as EventListenerOptions);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointerdown', this.handleLobbyPointerDown);
    window.removeEventListener('pointermove', this.handleLobbyPointerMove);
    window.removeEventListener('pointerup', this.handleLobbyPointerUp);
    window.removeEventListener('pointercancel', this.handleLobbyPointerUp);
    window.removeEventListener('dblclick', this.handleLobbyDblClick);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
  }

  private handleResize = (): void => {
    this.updateCameraAspects();
    const rect = this.container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.renderer.setSize(rect.width, rect.height, false);
    }
    this.setupRenderTarget();
  };

  private handlePointerLockError = (): void => {
    this.lastPointerLockExitAt = performance.now();
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked && !this.pointerLocked) {
      this.pointerLockIgnoreUntil = performance.now() + 250;
    } else if (!locked && this.pointerLocked) {
      this.lastPointerLockExitAt = performance.now();
    }
    this.pointerLocked = locked;
    this.emitHudNow();
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.touchInput = emptyTouchInputState();
    this.touchJumpQueued = false;
    this.touchCrouchQueued = false;
    this.touchFireQueued = false;
    this.touchLookPendingYaw = 0;
    this.touchLookPendingPitch = 0;
    this.touchAutoShooting = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.screen === 'playing' || this.screen === 'dropping') {
      e.preventDefault();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Never steal keystrokes, trigger emotes, or activate keybinds while typing in an input / chat / search box
    if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) {
      return;
    }
    const code = e.code || '';
    const key = e.key || '';
    const keyCode = e.keyCode || e.which;
    const isArrow =
      code === 'ArrowLeft' || key === 'ArrowLeft' || key === 'Left' || keyCode === 37 || code === 'Numpad4' ||
      code === 'ArrowRight' || key === 'ArrowRight' || key === 'Right' || keyCode === 39 || code === 'Numpad6' ||
      code === 'ArrowUp' || key === 'ArrowUp' || key === 'Up' || keyCode === 38 || code === 'Numpad8' ||
      code === 'ArrowDown' || key === 'ArrowDown' || key === 'Down' || keyCode === 40 || code === 'Numpad2';

    if (
      this.screen !== 'title' &&
      (code === 'Space' || key === ' ' || keyCode === 32 || isArrow)
    ) {
      e.preventDefault();
    }

    if (code) {
      if (!this.keys.has(code)) this.justPressed.add(code);
      this.keys.add(code);
      this.keys.add(`code:${code}`);
    }
    if (key) {
      if (!this.keys.has(key)) this.justPressed.add(key);
      this.keys.add(key);
      this.keys.add(`key:${key}`);
    }
    if (keyCode) {
      this.keys.add(`Key_${keyCode}`);
    }

    if (code === 'ArrowLeft' || key === 'ArrowLeft' || key === 'Left' || keyCode === 37 || code === 'Numpad4') {
      this.keys.add('ArrowLeft');
      this.keys.add('Left');
      this.keys.add('Key_37');
    }
    if (code === 'ArrowRight' || key === 'ArrowRight' || key === 'Right' || keyCode === 39 || code === 'Numpad6') {
      this.keys.add('ArrowRight');
      this.keys.add('Right');
      this.keys.add('Key_39');
    }
    if (code === 'ArrowUp' || key === 'ArrowUp' || key === 'Up' || keyCode === 38 || code === 'Numpad8') {
      this.keys.add('ArrowUp');
      this.keys.add('Up');
      this.keys.add('Key_38');
    }
    if (code === 'ArrowDown' || key === 'ArrowDown' || key === 'Down' || keyCode === 40 || code === 'Numpad2') {
      this.keys.add('ArrowDown');
      this.keys.add('Down');
      this.keys.add('Key_40');
    }

    if (code === this.keybind('emote')) {
      if (this.screen === 'title' || (this.screen === 'playing' && !this.p1Downed) || this.screen === 'waiting') {
        e.preventDefault();
        this.toggleEmoteWheel();
      }
      return;
    }

    const resolveEmoteHotkeyIndex = (keyCode: string): number => {
      if (keyCode.startsWith('Digit')) {
        const raw = Number(keyCode.slice(5));
        return raw === 0 ? 9 : raw - 1;
      }
      if (keyCode === 'Minus') return 10;
      if (keyCode === 'Equal') return 11;
      if (keyCode === 'BracketLeft') return 12;
      if (keyCode === 'BracketRight') return 13;
      return -1;
    };

    if (this.emoteWheelOpen) {
      if (code === 'Escape') {
        this.toggleEmoteWheel(false);
        return;
      }
      const emoteIdx = resolveEmoteHotkeyIndex(code);
      if (emoteIdx >= 0 && emoteIdx < EMOTES.length) {
        this.triggerEmote(EMOTES[emoteIdx].id);
        return;
      }
      if (code === 'KeyW' || code === 'KeyS' || code === 'Space') {
        this.toggleEmoteWheel(false);
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen !== 'title' && this.screen !== 'gameover') {
        this.togglePause();
      }
      return;
    }

    if (this.screen === 'title') {
      const emoteIdx = resolveEmoteHotkeyIndex(code);
      if (emoteIdx >= 0 && emoteIdx < EMOTES.length) {
        this.triggerEmote(EMOTES[emoteIdx].id);
      }
      return;
    }

    if (this.screen === 'waiting' && code === 'Space') {
      this.launchBattleBus();
      return;
    }
    if (this.screen === 'bus') {
      if (code === 'Space' && this.p1OnBus) {
        this.jumpFromBus();
        return;
      }
      if (this.twoPlayerMode && code === 'ShiftRight' && this.p2OnBus) {
        this.jumpP2FromBus();
        return;
      }
    }

    // Player 2 Split-Screen controls work across bus/dropping/playing
    if (this.twoPlayerMode && this.p2Alive && (this.screen === 'bus' || this.screen === 'dropping' || this.screen === 'playing')) {
      if (code === 'ShiftRight' && this.p2OnBus) {
        this.jumpP2FromBus();
        return;
      }
      if (code === 'ShiftRight' && this.p2Dropping) {
        const alt2 = Math.max(0, this.p2y - Math.max(WATER_LEVEL, groundHeightAt(this.p2x, this.p2z, this.activeMapId)));
        if (this.p2IsGliding || this.p2SkydiveElapsed >= GLIDER_MIN_SKYDIVE_TIME || alt2 <= GLIDER_UNLOCK_ALTITUDE) {
          this.p2IsGliding = !this.p2IsGliding;
        }
      } else if (!this.p2OnBus && !this.p2Dropping && this.p2BoogieTimer <= 0) {
        if (code === 'Quote') {
          this.stopP2Emote();
          this.p2BuildMode = !this.p2BuildMode;
          this.p2IsReloading = false;
          this.p2IsUsingConsumable = false;
          this.audio.playMenuClick();
        } else if (code === 'Slash') {
          this.triggerP2NextEmote();
        } else if (code === 'BracketLeft') {
          this.cycleP2Slot(-1);
        } else if (code === 'BracketRight') {
          this.cycleP2Slot(1);
        } else if (code === 'Comma') {
          this.stopP2Emote();
          const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
          this.p2BuildMode = true;
          this.p2SelectedBuildPiece = order[(order.indexOf(this.p2SelectedBuildPiece) + 1) % order.length];
          this.audio.playMenuClick();
        } else if (code === 'Minus') {
          const order: MaterialType[] = ['wood', 'stone', 'metal'];
          this.p2SelectedMaterial = order[(order.indexOf(this.p2SelectedMaterial) + 1) % order.length];
          this.audio.playMenuClick();
        } else if (code === 'Period') {
          this.stopP2Emote();
          this.tryP2Interact();
        } else if (code === 'Backslash') {
          this.stopP2Emote();
          this.tryStartP2Reload();
        } else if (code === 'Backspace') {
          e.preventDefault();
          this.dropP2ActiveItem();
        }
      }
    }

    if (this.screen !== 'playing' && this.screen !== 'dropping') return;

    if (code === this.keybind('build') && !this.p1Downed) {
      this.stopEmote();
      this.buildMode = !this.buildMode;
      if (!this.buildMode) this.buildPreviewInitialized = false;
      this.buildPreviewGroup.visible = this.buildMode;
      this.isReloading = false;
      this.isUsingConsumable = false;
      this.audio.playMenuClick();
    } else if (code === this.keybind('pickaxe')) {
      this.selectSlot(0);
    } else if (code === 'Digit1') {
      if (this.buildMode) this.selectBuildPiece('wall');
      else this.selectSlot(1);
    } else if (code === 'Digit2') {
      if (this.buildMode) this.selectBuildPiece('floor');
      else this.selectSlot(2);
    } else if (code === 'Digit3') {
      if (this.buildMode) this.selectBuildPiece('ramp');
      else this.selectSlot(3);
    } else if (code === 'Digit4') {
      if (this.buildMode) this.selectBuildPiece('roof');
      else this.selectSlot(4);
    } else if (code === 'Digit5') {
      this.selectSlot(5);
    } else if (code === this.keybind('wall')) {
      this.selectBuildPiece('wall');
    } else if (code === this.keybind('floor')) {
      this.selectBuildPiece('floor');
    } else if (code === this.keybind('ramp')) {
      if (this.buildMode) {
        this.selectBuildPiece('ramp');
      }
    } else if (code === this.keybind('roof')) {
      this.selectBuildPiece('roof');
    } else if ((code === this.keybind('drop') || (!this.twoPlayerMode && code === 'Backspace')) && !this.p1Downed) {
      if (this.buildMode) {
        this.cycleMaterial();
      } else {
        this.dropActiveItem();
      }
    } else if (code === this.keybind('edit') && !this.p1Downed) {
      this.tryEditStructureAtCrosshair();
    } else if (this.spectatingActive && (code === 'ArrowLeft' || code === 'KeyA')) {
      this.cycleSpectateTarget(-1);
    } else if (this.spectatingActive && (code === 'ArrowRight' || code === 'KeyD')) {
      this.cycleSpectateTarget(1);
    } else if (code === 'KeyN' && this.activeGameMode === 'sandbox' && this.screen === 'playing') {
      this.spawnSandboxBot();
    } else if (code === 'KeyK') {
      if ((this.activeGameMode === 'arena_1v1' || this.activeGameMode === 'sandbox') && !this.twoPlayerMode) {
        this.resetArenaBuilds();
      }
    } else if (code === this.keybind('reload') && !this.p1Downed) {
      if (this.buildMode) this.cycleMaterial();
      else this.tryStartReload();
    } else if (code === this.keybind('interact') && !this.p1Downed) {
      this.tryInteract();
    } else if (code === 'BracketLeft' && (!this.twoPlayerMode || !this.p2Alive)) {
      this.selectSlot((this.activeSlot + 5) % 6);
    } else if (code === 'BracketRight' && (!this.twoPlayerMode || !this.p2Alive)) {
      this.selectSlot((this.activeSlot + 1) % 6);
    } else if (code === this.keybind('jump') && this.screen === 'dropping') {
      const alt = Math.max(0, this.py - Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz, this.activeMapId)));
      if (this.isGliding || this.skydiveElapsed >= GLIDER_MIN_SKYDIVE_TIME || alt <= GLIDER_UNLOCK_ALTITUDE) {
        this.isGliding = !this.isGliding;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code || '';
    const key = e.key || '';
    const keyCode = e.keyCode || e.which;
    if (code) {
      this.keys.delete(code);
      this.keys.delete(`code:${code}`);
    }
    if (key) {
      this.keys.delete(key);
      this.keys.delete(`key:${key}`);
    }
    if (keyCode) {
      this.keys.delete(`Key_${keyCode}`);
    }
    if (code === 'ArrowLeft' || key === 'ArrowLeft' || key === 'Left' || keyCode === 37 || code === 'Numpad4') {
      this.keys.delete('ArrowLeft');
      this.keys.delete('Left');
      this.keys.delete('Key_37');
    }
    if (code === 'ArrowRight' || key === 'ArrowRight' || key === 'Right' || keyCode === 39 || code === 'Numpad6') {
      this.keys.delete('ArrowRight');
      this.keys.delete('Right');
      this.keys.delete('Key_39');
    }
    if (code === 'ArrowUp' || key === 'ArrowUp' || key === 'Up' || keyCode === 38 || code === 'Numpad8') {
      this.keys.delete('ArrowUp');
      this.keys.delete('Up');
      this.keys.delete('Key_38');
    }
    if (code === 'ArrowDown' || key === 'ArrowDown' || key === 'Down' || keyCode === 40 || code === 'Numpad2') {
      this.keys.delete('ArrowDown');
      this.keys.delete('Down');
      this.keys.delete('Key_40');
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' && this.screen !== 'dropping' && this.screen !== 'bus') return;
    if (performance.now() < this.pointerLockIgnoreUntil) return;
    if (this.pointerLocked || (e.buttons & 1) !== 0 || (e.buttons & 2) !== 0) {
      const mx = THREE.MathUtils.clamp(e.movementX, -45, 45);
      const my = THREE.MathUtils.clamp(e.movementY, -45, 45);
      const sens = 0.0024 * this.settings.sensitivity * (this.isScopedNow() ? 0.45 : 1.0);
      this.pYaw -= mx * sens;
      this.pPitch = THREE.MathUtils.clamp(this.pPitch + my * sens, -0.95, 1.05);
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' && this.screen !== 'dropping') return;
    if (this.emoteWheelOpen) return;
    const target = e.target as HTMLElement | null;
    if (target && target !== this.renderer.domElement && target.closest('button')) return;

    this.stopEmote();
    this.audio.unlock();

    // In 1v1 Arena mode, clicking directly on any Weapon Wall tile instantly equips it (skip when building!)
    if (e.button === 0 && this.screen === 'playing' && this.activeGameMode === 'arena_1v1' && !this.buildMode) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndcX = this.pointerLocked ? 0 : ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ndcY = this.pointerLocked ? 0 : -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const wallHit = this.raycastArenaWeaponWall(this.worldCam, ndcX, ndcY);
      if (wallHit) {
        this.grantWallEntryToP1(wallHit.entry, wallHit.point);
        return;
      }
    }

    if (!this.pointerLocked) {
      this.requestPointerLock();
    }
    if (e.button === 0) {
      if (!this.mouseLeft) this.mouseLeftJustPressed = true;
      this.mouseLeft = true;
    } else if (e.button === 2) {
      if (this.buildMode) {
        this.buildMode = false;
        this.buildPreviewGroup.visible = false;
        this.audio.playMenuClick();
      } else {
        this.mouseRight = true;
      }
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeft = false;
    if (e.button === 2) this.mouseRight = false;
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.screen !== 'playing') return;
    if (this.buildMode) {
      const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
      const dir = e.deltaY > 0 ? 1 : -1;
      const idx = (order.indexOf(this.selectedBuildPiece) + dir + order.length) % order.length;
      this.selectedBuildPiece = order[idx];
      this.audio.playMenuClick();
    } else {
      const dir = e.deltaY > 0 ? 1 : -1;
      this.selectSlot((this.activeSlot + dir + 6) % 6);
    }
  };

  private loop = (): void => {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.elapsed += dt;
    this.update(dt);
    this.renderFrame();

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.destroyed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private renderFrame(): void {
    const isLobby = this.screen === 'title';
    const splitCount = this.getEffectiveSplitCount();
    const splitActive =
      splitCount >= 2 &&
      !isLobby &&
      this.screen !== 'gameover' &&
      !this.isAllLocalOnBus();

    const thermalP1 = !isLobby && this.isThermalActive(false);
    const thermalP2 = splitActive && splitCount === 2 && this.isThermalActive(true);
    this.quadMat.uniforms.uSplitActive.value = splitActive && splitCount === 2 ? 1.0 : 0.0;
    this.quadMat.uniforms.uThermalP1.value = thermalP1 && splitCount <= 2 ? 1.0 : 0.0;
    this.quadMat.uniforms.uThermalP2.value = thermalP2 ? 1.0 : 0.0;

    this.renderer.setRenderTarget(this.renderTarget);
    if (splitActive) {
      const w = this.renderTarget.width;
      const h = this.renderTarget.height;
      const halfW = Math.floor(w / 2);
      const halfH = Math.floor(h / 2);
      const prevAutoClear = this.renderer.autoClear;
      this.renderer.setScissorTest(true);
      this.renderer.autoClear = false;
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.setScissor(0, 0, w, h);
      this.renderer.clear();

      if (splitCount === 2) {
        // Left half: P1
        this.renderer.setViewport(0, 0, halfW, h);
        this.renderer.setScissor(0, 0, halfW, h);
        if (thermalP1) this.setThermalSceneMode(true, false);
        this.renderer.render(this.worldScene, this.worldCam);
        if (thermalP1) this.setThermalSceneMode(false);

        // Right half: P2
        this.renderer.setViewport(halfW, 0, w - halfW, h);
        this.renderer.setScissor(halfW, 0, w - halfW, h);
        if (thermalP2) this.setThermalSceneMode(true, true);
        this.renderer.render(this.worldScene, this.p2Cam);
        if (thermalP2) this.setThermalSceneMode(false);
      } else {
        // Top-Left: P1 (WebGL origin is bottom-left!)
        this.renderer.setViewport(0, halfH, halfW, h - halfH);
        this.renderer.setScissor(0, halfH, halfW, h - halfH);
        this.renderer.render(this.worldScene, this.worldCam);

        // Top-Right: P2
        this.renderer.setViewport(halfW, halfH, w - halfW, h - halfH);
        this.renderer.setScissor(halfW, halfH, w - halfW, h - halfH);
        this.renderer.render(this.worldScene, this.p2Cam);

        const ep3 = this.extraPlayers.find((p) => p.slotNum === 3);
        const ep4 = this.extraPlayers.find((p) => p.slotNum === 4);
        if (splitCount === 3 && ep3) {
          // Bottom full width: P3
          this.renderer.setViewport(0, 0, w, halfH);
          this.renderer.setScissor(0, 0, w, halfH);
          this.renderer.render(this.worldScene, ep3.cam);
        } else if (splitCount >= 4) {
          if (ep3) {
            // Bottom-Left: P3
            this.renderer.setViewport(0, 0, halfW, halfH);
            this.renderer.setScissor(0, 0, halfW, halfH);
            this.renderer.render(this.worldScene, ep3.cam);
          }
          if (ep4) {
            // Bottom-Right: P4
            this.renderer.setViewport(halfW, 0, w - halfW, halfH);
            this.renderer.setScissor(halfW, 0, w - halfW, halfH);
            this.renderer.render(this.worldScene, ep4.cam);
          }
        }
      }

      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.autoClear = prevAutoClear;
    } else {
      this.renderer.setScissorTest(false);
      if (thermalP1) this.setThermalSceneMode(true, false);
      this.renderer.render(isLobby ? this.lobbyScene : this.worldScene, isLobby ? this.lobbyCam : this.worldCam);
      if (thermalP1) this.setThermalSceneMode(false);
    }
    this.renderer.setRenderTarget(null);
    const cw = Math.max(1, this.container.clientWidth || window.innerWidth);
    const ch = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, cw, ch);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  private stepBattleBusAndBotDrops(dt: number): void {
    if (!this.busGroup.visible) return;
    this.busProgress += dt * 0.036;
    const t = Math.min(1, this.busProgress);
    this.busGroup.position.lerpVectors(this.busStart, this.busEnd, t);
    this.busGroup.position.y += Math.sin(this.elapsed * 1.9) * 0.65;
    this.busGroup.lookAt(this.busEnd);
    this.busGroup.rotateZ(Math.sin(this.elapsed * 1.3) * 0.035);

    const flameOuter = this.busGroup.getObjectByName('busFlameOuter');
    const flameInner = this.busGroup.getObjectByName('busFlameInner');
    const thruster = this.busGroup.getObjectByName('busThruster');
    const flicker = 0.85 + Math.sin(this.elapsed * 32) * 0.18 + Math.cos(this.elapsed * 19) * 0.1;
    if (flameOuter) flameOuter.scale.set(1, flicker, 1);
    if (flameInner) flameInner.scale.set(1, 0.9 + Math.sin(this.elapsed * 41) * 0.22, 1);
    if (thruster) thruster.scale.set(1 + Math.sin(this.elapsed * 24) * 0.08, 0.9 + flicker * 0.2, 1 + Math.sin(this.elapsed * 24) * 0.08);

    // Bots jump independently along their individual bus progress slots
    const busFwd = _v2.subVectors(this.busEnd, this.busStart).normalize();
    const busSideX = -busFwd.z;
    const busSideZ = busFwd.x;
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (!bot.alive || bot.state !== 'WAITING' || t < bot.dropAtBusProgress) continue;
      bot.state = 'DROPPING';
      bot.weaponId = 'pickaxe';
      bot.rarity = 'common';
      bot.ammoInMag = 0;
      bot.shield = 0;
      const sideSign = i % 2 === 0 ? 1 : -1;
      const lateralDist = 2.6 + (i % 4) * 1.4;
      const fwdLead = 3.5 + (i % 3) * 1.6;
      bot.x = this.busGroup.position.x + busFwd.x * fwdLead + busSideX * sideSign * lateralDist;
      bot.y = this.busGroup.position.y - 3.0 - (i % 3) * 0.8;
      bot.z = this.busGroup.position.z + busFwd.z * fwdLead + busSideZ * sideSign * lateralDist;
      bot.vx = busFwd.x * 16 + busSideX * sideSign * 6.5;
      bot.vy = -8.5;
      bot.vz = busFwd.z * 16 + busSideZ * sideSign * 6.5;
      const spreadAng = (i * 2.39996) % (Math.PI * 2);
      const activePois = getIslandPois(this.activeMapId);
      const poi = activePois[bot.targetPoiIdx % activePois.length];
      bot.targetX = poi.x + Math.cos(spreadAng) * (10 + (i % 6) * 8);
      bot.targetZ = poi.z + Math.sin(spreadAng) * (10 + (i % 6) * 8);
      bot.rig.glider.visible = false;
      bot.rig.heldWeaponGroup.visible = false;
      bot.rig.shadowDisc.visible = false;
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.visible = true;
    }

    if (t >= 1) {
      this.busGroup.visible = false;
      if (this.p1OnBus) this.jumpFromBus();
      if (this.twoPlayerMode && this.p2OnBus) this.jumpP2FromBus();
      for (const ep of this.extraPlayers) {
        if (ep.alive && ep.onBus) this.jumpExtraPlayerFromBus(ep);
      }
    }
  }

  private update(dt: number): void {
    if (this.screen === 'title') {
      const padsNow = this.gamepadTracker.pollAllConnected();
      if (padsNow.length !== this.connectedControllers) {
        this.connectedControllers = padsNow.length;
        this.emitHudNow();
      }
      const previewingGlider = !this.activeEmote && this.lockerPreviewMode === 'glider';
      this.lobbyRig.glider.visible = previewingGlider;
      this.lobbyRig.glider.scale.setScalar(previewingGlider ? 0.8 : 0.84);
      const camBlend = Math.min(1, dt * 10);
      const targetGliderY = previewingGlider ? 2.02 : 2.35;
      const targetGliderTilt = previewingGlider ? 0.24 : 0;
      this.lobbyRig.glider.position.y += (targetGliderY - this.lobbyRig.glider.position.y) * camBlend;
      this.lobbyRig.glider.rotation.x += (targetGliderTilt - this.lobbyRig.glider.rotation.x) * camBlend;

      const localX = this.lobbyRig.root.position.x;
      const localZ = this.lobbyRig.root.position.z;
      const targetCamX = previewingGlider ? localX : 0.05;
      const targetCamY = previewingGlider ? 2.75 : 1.68;
      const targetCamZ = previewingGlider ? 6.4 : 6.2;
      this.lobbyCam.position.x += (targetCamX - this.lobbyCam.position.x) * camBlend;
      this.lobbyCam.position.y += (targetCamY - this.lobbyCam.position.y) * camBlend;
      this.lobbyCam.position.z += (targetCamZ - this.lobbyCam.position.z) * camBlend;
      this.lobbyCam.lookAt(previewingGlider ? localX : 0.05, previewingGlider ? 1.55 : 1.0, previewingGlider ? localZ : -0.25);

      if (!this.lobbyDragActive) {
        this.lobbyDragYaw += this.lobbyDragVel * dt;
        this.lobbyDragVel *= Math.exp(-5.5 * dt);
        if (Math.abs(this.lobbyDragVel) < 0.01) this.lobbyDragVel = 0;
      }
      for (let i = 0; i < this.lobbySlotRigs.length; i++) {
        const rig = this.lobbySlotRigs[i];
        const sil = this.lobbySlotSilhouettes[i];
        if (i === this.lobbyLocalSlotIndex && rig.root.visible) {
          if (this.activeEmote) {
            rig.heldWeaponGroup.visible = false;
            animateCharacterRig(rig, 'emote', this.elapsed, 0, false, true, this.activeEmote, dt);
            rig.root.rotation.y = this.lobbyDragYaw + Math.sin(this.elapsed * 0.7) * 0.12;
          } else {
            rig.heldWeaponGroup.visible = this.lockerPreviewMode === 'pickaxe';
            const poseId: LobbyPoseId = this.settings.selectedLobbyPose ?? 'heroic';
            applyLobbyIdlePose(rig, poseId, this.elapsed);
            rig.root.rotation.y = this.lobbyDragYaw + Math.sin(this.elapsed * 0.5) * (previewingGlider ? 0.3 : 0.14);
          }
        } else if (rig.root.visible) {
          applyLobbyIdlePose(rig, i === 1 ? 'arms_crossed' : i === 2 ? 'relaxed' : 'tactical', this.elapsed + i * 0.9);
          rig.root.rotation.y = Math.sin(this.elapsed * 0.4 + i) * 0.1;
        }
        if (sil.root.visible) {
          animateCharacterRig(sil, 'idle', this.elapsed + i * 1.1, 0, true, true, null, dt);
        }
      }
      this.audio.setVehicleAudioState(false);
      return;
    }

    if (this.screen === 'paused') return;

    if (this.screenHitstop > 0) {
      this.screenHitstop = Math.max(0, this.screenHitstop - dt);
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.5);
      return;
    }

    this.textures.water.offset.x = (this.elapsed * 0.04) % 1;
    this.textures.water.offset.y = (this.elapsed * 0.03) % 1;
    this.textures.storm.offset.x = (this.elapsed * 0.08) % 1;
    this.textures.storm.offset.y = (this.elapsed * 0.05) % 1;
    this.builtWorld?.update?.(dt, this.elapsed);

    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    if (this.hitmarkerTimer <= 0) {
      this.hitmarkerShieldBreak = false;
      this.hitmarkerElim = false;
    }
    if (this.damageDirections.length > 0) {
      this.damageDirections = this.damageDirections
        .map((d) => ({ ...d, timer: d.timer - dt }))
        .filter((d) => d.timer > 0);
    }
    for (const rv of this.rebootVans) {
      const mat = rv.beacon.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.14 + Math.sin(this.elapsed * 3.2) * 0.08;
      rv.holoCard.rotation.y = this.elapsed * 1.45;
      rv.holoCard.position.y = 4.05 + Math.sin(this.elapsed * 2.8) * 0.16;
      rv.dishRing.rotation.z = this.elapsed * 0.8;
    }
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.pShootTimer = Math.max(0, this.pShootTimer - dt);
    this.pBoogieTimer = Math.max(0, this.pBoogieTimer - dt);
    this.buildCooldown = Math.max(0, this.buildCooldown - dt);
    this.p2ShootTimer = Math.max(0, this.p2ShootTimer - dt);
    this.p2BoogieTimer = Math.max(0, this.p2BoogieTimer - dt);
    this.p2HitmarkerTimer = Math.max(0, this.p2HitmarkerTimer - dt);
    this.p2DamageFlashTimer = Math.max(0, this.p2DamageFlashTimer - dt);
    this.p2BuildCooldown = Math.max(0, this.p2BuildCooldown - dt);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    const p1Rec = decayRecoil(this.pRecoilPitch, this.pRecoilYaw, dt);
    this.pRecoilPitch = p1Rec.pitchRecoil;
    this.pRecoilYaw = p1Rec.yawRecoil;
    const p2Rec = decayRecoil(this.p2RecoilPitch, this.p2RecoilYaw, dt);
    this.p2RecoilPitch = p2Rec.pitchRecoil;
    this.p2RecoilYaw = p2Rec.yawRecoil;

    const allPads = this.gamepadTracker.pollAllConnected();
    this.connectedControllers = allPads.length;
    const splitCount = this.getEffectiveSplitCount();
    const padMap = assignControllersToPlayers(allPads.length, splitCount, !!this.settings.p1Controller);
    const getAssignedPad = (slot: 1 | 2 | 3 | 4): GamepadSnapshot => {
      const idx = padMap[slot];
      return idx !== null ? (allPads[idx] ?? emptyGamepadSnapshot()) : emptyGamepadSnapshot();
    };

    this.p1GamepadSnap = getAssignedPad(1);
    this.p2GamepadSnap = splitCount >= 2 ? getAssignedPad(2) : emptyGamepadSnapshot();
    for (const ep of this.extraPlayers) {
      ep.gamepadSnap = splitCount >= ep.slotNum ? getAssignedPad(ep.slotNum) : emptyGamepadSnapshot();
      ep.shootTimer = Math.max(0, ep.shootTimer - dt);
      ep.boogieTimer = Math.max(0, ep.boogieTimer - dt);
      ep.hitmarkerTimer = Math.max(0, ep.hitmarkerTimer - dt);
      ep.damageFlashTimer = Math.max(0, ep.damageFlashTimer - dt);
      ep.buildCooldown = Math.max(0, ep.buildCooldown - dt);
      const epRec = decayRecoil(ep.recoilPitch, ep.recoilYaw, dt);
      ep.recoilPitch = epRec.pitchRecoil;
      ep.recoilYaw = epRec.yawRecoil;
    }

    // P1 Controller discrete actions (Fortnite Builder Pro)
    if (this.p1GamepadSnap.connected && (this.screen === 'waiting' || this.screen === 'bus' || this.screen === 'dropping' || this.screen === 'playing')) {
      const gp1 = this.p1GamepadSnap;
      if (gp1.pauseJust) {
        this.togglePause();
      } else if (this.screen === 'waiting' && gp1.jumpJust) {
        this.launchBattleBus();
      } else if (this.screen === 'bus' && gp1.jumpJust && this.p1OnBus) {
        this.jumpFromBus();
      } else if (this.screen === 'dropping' && gp1.jumpJust) {
        const alt = Math.max(0, this.py - Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz, this.activeMapId)));
        if (this.isGliding || this.skydiveElapsed >= GLIDER_MIN_SKYDIVE_TIME || alt <= GLIDER_UNLOCK_ALTITUDE) {
          this.isGliding = !this.isGliding;
        }
      } else if (this.screen === 'playing' && this.pAlive && !this.p1Downed && this.pBoogieTimer <= 0) {
        if (gp1.buildJust) {
          this.stopEmote();
          this.buildMode = !this.buildMode;
          if (!this.buildMode) this.buildPreviewInitialized = false;
          this.buildPreviewGroup.visible = this.buildMode;
          this.isReloading = false;
          this.isUsingConsumable = false;
          this.audio.playMenuClick();
        }
        if (gp1.pickaxeJust) this.selectSlot(0);
        if (gp1.slotPrevJust) {
          if (this.buildMode) {
            const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
            this.selectedBuildPiece = order[(order.indexOf(this.selectedBuildPiece) + order.length - 1) % order.length];
            this.audio.playMenuClick();
          } else {
            this.selectSlot((this.activeSlot + 5) % 6);
          }
        }
        if (gp1.slotNextJust) {
          if (this.buildMode) {
            const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
            this.selectedBuildPiece = order[(order.indexOf(this.selectedBuildPiece) + 1) % order.length];
            this.audio.playMenuClick();
          } else {
            this.selectSlot((this.activeSlot + 1) % 6);
          }
        }
        if (gp1.buildPieceCycleJust) {
          const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
          this.selectBuildPiece(order[(order.indexOf(this.selectedBuildPiece) + 1) % order.length]);
        }
        if (gp1.buildMatCycleJust) this.cycleMaterial();
        if (gp1.editJust) this.tryEditStructureAtCrosshair();
        if (gp1.crouchJust) {
          const sp1 = Math.hypot(this.pvx, this.pvz);
          if (!(this.pGrounded && sp1 >= SLIDE_TRIGGER_SPEED)) {
            this.p1CrouchToggled = !this.p1CrouchToggled;
          }
        }
        if (gp1.dropJust) this.dropActiveItem();
        if (gp1.emoteJust) {
          const nextIdx = this.activeEmote ? (EMOTES.findIndex((em) => em.id === this.activeEmote) + 1) % EMOTES.length : 0;
          this.triggerEmote(EMOTES[nextIdx].id);
        }
        if (gp1.interactJust) {
          if (this.activeVehicleId || this.computeInteractPrompt()) {
            this.tryInteract();
          } else {
            this.tryStartReload();
          }
        } else if (gp1.reloadJust) {
          this.tryStartReload();
        }
      }
    }

    // P2 Controller discrete actions
    if (this.twoPlayerMode && this.p2GamepadSnap.connected && this.p2Alive && (this.screen === 'bus' || this.screen === 'dropping' || this.screen === 'playing')) {
      const gp = this.p2GamepadSnap;
      if (gp.jumpJust && this.p2OnBus) {
        this.jumpP2FromBus();
      } else if (gp.jumpJust && this.p2Dropping) {
        const alt2 = Math.max(0, this.p2y - Math.max(WATER_LEVEL, groundHeightAt(this.p2x, this.p2z, this.activeMapId)));
        if (this.p2IsGliding || this.p2SkydiveElapsed >= GLIDER_MIN_SKYDIVE_TIME || alt2 <= GLIDER_UNLOCK_ALTITUDE) {
          this.p2IsGliding = !this.p2IsGliding;
        }
      } else if (!this.p2OnBus && !this.p2Dropping && !this.p2Downed && this.p2BoogieTimer <= 0) {
        if (gp.buildJust) {
          this.stopP2Emote();
          this.p2BuildMode = !this.p2BuildMode;
          this.p2IsReloading = false;
          this.p2IsUsingConsumable = false;
          this.audio.playMenuClick();
        }
        if (gp.pickaxeJust) {
          this.stopP2Emote();
          this.p2BuildMode = false;
          this.p2ActiveSlot = 0;
          this.refreshP2HeldWeaponMesh();
          this.audio.playMenuClick();
        }
        if (gp.crouchJust) {
          const sp2 = Math.hypot(this.p2vx, this.p2vz);
          if (!(this.p2Grounded && sp2 >= SLIDE_TRIGGER_SPEED)) {
            this.p2CrouchToggled = !this.p2CrouchToggled;
          }
        }
        if (gp.emoteJust) this.triggerP2NextEmote();
        if (gp.slotPrevJust) {
          if (this.p2BuildMode) {
            const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
            this.p2SelectedBuildPiece = order[(order.indexOf(this.p2SelectedBuildPiece) + order.length - 1) % order.length];
            this.audio.playMenuClick();
          } else {
            this.cycleP2Slot(-1);
          }
        }
        if (gp.slotNextJust) {
          if (this.p2BuildMode) {
            const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
            this.p2SelectedBuildPiece = order[(order.indexOf(this.p2SelectedBuildPiece) + 1) % order.length];
            this.audio.playMenuClick();
          } else {
            this.cycleP2Slot(1);
          }
        }
        if (gp.interactJust) {
          this.stopP2Emote();
          if (this.p2ActiveVehicleId || this.computeP2InteractPrompt()) {
            this.tryP2Interact();
          } else {
            this.tryStartP2Reload();
          }
        } else if (gp.reloadJust) {
          this.stopP2Emote();
          this.tryStartP2Reload();
        }
        if (gp.dropJust) this.dropP2ActiveItem();
        if (gp.buildPieceCycleJust) {
          const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
          this.p2BuildMode = true;
          this.p2SelectedBuildPiece = order[(order.indexOf(this.p2SelectedBuildPiece) + 1) % order.length];
          this.audio.playMenuClick();
        }
        if (gp.buildMatCycleJust) {
          const order: MaterialType[] = ['wood', 'stone', 'metal'];
          this.p2SelectedMaterial = order[(order.indexOf(this.p2SelectedMaterial) + 1) % order.length];
          this.audio.playMenuClick();
        }
        if (gp.editJust) {
          const editSt = this.raycastPlacedStructure(this.p2Cam, 8.5);
          if (editSt) {
            editSt.editState = cycleBuildEditState(editSt.piece, editSt.editState);
            this.buildStructurePieceVisualsAndColliders(editSt);
            this.audio.playBuildEdit();
          }
        }
      }
    }

    // P3 & P4 Controller discrete actions
    for (const ep of this.extraPlayers) {
      if (ep.slotNum > splitCount || !ep.alive || !ep.gamepadSnap.connected) continue;
      if (this.screen !== 'bus' && this.screen !== 'dropping' && this.screen !== 'playing') continue;
      const gp = ep.gamepadSnap;
      if (gp.jumpJust && ep.onBus) {
        this.jumpExtraPlayerFromBus(ep);
      } else if (gp.jumpJust && ep.dropping) {
        const altE = Math.max(0, ep.y - Math.max(WATER_LEVEL, groundHeightAt(ep.x, ep.z, this.activeMapId)));
        if (ep.isGliding || ep.skydiveElapsed >= GLIDER_MIN_SKYDIVE_TIME || altE <= GLIDER_UNLOCK_ALTITUDE) {
          ep.isGliding = !ep.isGliding;
        }
      } else if (!ep.onBus && !ep.dropping && !ep.downed && ep.boogieTimer <= 0) {
        if (gp.buildJust) {
          ep.activeEmote = null;
          ep.buildMode = !ep.buildMode;
          ep.isReloading = false;
          ep.isUsingConsumable = false;
          this.audio.playMenuClick();
        }
        if (gp.pickaxeJust) {
          ep.activeEmote = null;
          ep.buildMode = false;
          ep.activeSlot = 0;
          this.refreshExtraPlayerHeldWeaponMesh(ep);
          this.audio.playMenuClick();
        }
        if (gp.crouchJust) ep.crouchToggled = !ep.crouchToggled;
        if (gp.emoteJust) {
          const def = EMOTES[ep.emoteIndex % EMOTES.length];
          ep.emoteIndex = (ep.emoteIndex + 1) % EMOTES.length;
          ep.buildMode = false;
          ep.activeEmote = def.id;
        }
        if (gp.slotPrevJust) {
          if (ep.buildMode) {
            const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
            ep.selectedBuildPiece = order[(order.indexOf(ep.selectedBuildPiece) + order.length - 1) % order.length];
            this.audio.playMenuClick();
          } else {
            this.cycleExtraPlayerSlot(ep, -1);
          }
        }
        if (gp.slotNextJust) {
          if (ep.buildMode) {
            const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
            ep.selectedBuildPiece = order[(order.indexOf(ep.selectedBuildPiece) + 1) % order.length];
            this.audio.playMenuClick();
          } else {
            this.cycleExtraPlayerSlot(ep, 1);
          }
        }
        if (gp.interactJust) {
          ep.activeEmote = null;
          this.tryExtraPlayerInteract(ep);
        } else if (gp.reloadJust) {
          ep.activeEmote = null;
          this.tryStartExtraPlayerReload(ep);
        }
        if (gp.dropJust) {
          const item = ep.slots[ep.activeSlot];
          if (canDropSlotItem(item) && item) {
            const pos = computeDropPosition(ep.x, ep.y, ep.z, ep.yaw, 2.2);
            ep.slots[ep.activeSlot] = null;
            this.spawnPickup(pos.x, pos.y, pos.z, item.kind, { ...item });
            this.refreshExtraPlayerHeldWeaponMesh(ep);
            this.audio.playMenuClick();
          }
        }
        if (gp.buildPieceCycleJust) {
          const order: BuildPieceType[] = ['wall', 'floor', 'ramp', 'roof'];
          ep.buildMode = true;
          ep.selectedBuildPiece = order[(order.indexOf(ep.selectedBuildPiece) + 1) % order.length];
          this.audio.playMenuClick();
        }
        if (gp.buildMatCycleJust) {
          const order: MaterialType[] = ['wood', 'stone', 'metal'];
          ep.selectedMaterial = order[(order.indexOf(ep.selectedMaterial) + 1) % order.length];
          this.audio.playMenuClick();
        }
        if (gp.editJust) {
          const editSt = this.raycastPlacedStructure(ep.cam, 8.5);
          if (editSt) {
            editSt.editState = cycleBuildEditState(editSt.piece, editSt.editState);
            this.buildStructurePieceVisualsAndColliders(editSt);
            this.audio.playBuildEdit();
          }
        }
      }
    }
    if (this.autoMatNoticeTimer > 0) {
      this.autoMatNoticeTimer = Math.max(0, this.autoMatNoticeTimer - dt);
      if (this.autoMatNoticeTimer <= 0) this.autoMatNotice = null;
    }
    if (this.killBannerTimer > 0) {
      this.killBannerTimer -= dt;
      if (this.killBannerTimer <= 0) this.killBannerText = null;
    }
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBannerText = null;
    }
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleMesh.visible = false;
    }

    // Snappy pop-in scale smoothing for placed player structures
    for (const st of this.placedStructures) {
      if (st.age < 0.1) {
        st.age = Math.min(0.1, st.age + dt);
        const k = st.age / 0.1;
        const ease = 1 - Math.pow(1 - k, 3);
        st.mesh.scale.set(0.94 + ease * 0.06, 0.25 + ease * 0.75, 0.94 + ease * 0.06);
      }
    }

    if (this.screen === 'waiting') {
      this.waitingTimer -= dt;
      this.updatePlayerWaitingOrGrounded(dt);
      this.updateThirdPersonCamera(dt);
      if (this.twoPlayerMode && this.p2Alive) {
        this.updatePlayer2(dt, false);
        this.updatePlayer2Camera(dt);
      }
      for (const ep of this.extraPlayers) {
        if (ep.slotNum <= splitCount && ep.alive) {
          this.updateExtraPlayer(ep, dt, false);
          this.updateExtraPlayerCamera(ep, dt);
        }
      }
      if (this.waitingTimer <= 0) {
        this.launchBattleBus();
      }
      this.throttleHudEmit(dt);
      this.justPressed.clear();
      this.mouseLeftJustPressed = false;
      return;
    }

    if (this.screen === 'bus') {
      this.stepBattleBusAndBotDrops(dt);
      if (this.worldScene.fog instanceof THREE.Fog) {
        this.worldScene.fog.near = this.renderBudget.busFogNear;
        this.worldScene.fog.far = this.renderBudget.busFogFar;
      }

      this.applyArrowCameraLook(dt);

      const fwd = _v1.subVectors(this.busEnd, this.busStart).normalize();
      const side = _v4.set(-fwd.z, 0, fwd.x);
      if (this.p1OnBus) {
        const busCamDist = 42.0;
        const busPitch = THREE.MathUtils.clamp(this.pPitch, -0.65, 0.75);
        const camOffX = Math.sin(this.pYaw) * Math.cos(busPitch) * busCamDist;
        const camOffY = Math.sin(busPitch) * busCamDist + 18.0;
        const camOffZ = Math.cos(this.pYaw) * Math.cos(busPitch) * busCamDist;
        this.worldCam.position.set(
          this.busGroup.position.x + camOffX,
          this.busGroup.position.y + camOffY,
          this.busGroup.position.z + camOffZ
        );
        this.worldCam.lookAt(
          this.busGroup.position.x - camOffX * 0.35,
          this.busGroup.position.y - 10.0,
          this.busGroup.position.z - camOffZ * 0.35
        );
      }
      if (this.twoPlayerMode && this.p2Alive) {
        if (this.p2OnBus) {
          if (this.p1OnBus) {
            this.p2Yaw = this.pYaw;
            this.p2Pitch = this.pPitch;
            this.p2Cam.position.copy(this.worldCam.position);
            const busPitch = THREE.MathUtils.clamp(this.p2Pitch, -0.65, 0.75);
            const camOffX = Math.sin(this.p2Yaw) * Math.cos(busPitch) * 42.0;
            const camOffZ = Math.cos(this.p2Yaw) * Math.cos(busPitch) * 42.0;
            this.p2Cam.lookAt(
              this.busGroup.position.x - camOffX * 0.35,
              this.busGroup.position.y - 10.0,
              this.busGroup.position.z - camOffZ * 0.35
            );
          } else {
            this.applyP2CameraLook(dt);
            this.updateBusOrbitCamera(this.p2Cam, this.p2Yaw, this.p2Pitch);
          }
        } else {
          this.updatePlayer2(dt, true);
          this.updatePlayer2Camera(dt);
        }
      }
      for (const ep of this.extraPlayers) {
        if (ep.slotNum > splitCount || !ep.alive) continue;
        if (ep.onBus) {
          if (ep.gamepadSnap.connected) {
            const sens = 2.4 * this.settings.sensitivity;
            ep.yaw -= ep.gamepadSnap.lookRight * sens * dt;
            ep.pitch = THREE.MathUtils.clamp(ep.pitch + ep.gamepadSnap.lookDown * sens * 0.72 * dt, -0.65, 0.75);
          }
          this.updateBusOrbitCamera(ep.cam, ep.yaw, ep.pitch);
        } else {
          this.updateExtraPlayer(ep, dt, true);
          this.updateExtraPlayerCamera(ep, dt);
        }
      }
      this.updateBots(dt);
      if (this.busProgress >= 0.96 && this.p1OnBus) {
        this.jumpFromBus();
      }
      this.throttleHudEmit(dt);
      this.justPressed.clear();
      this.mouseLeftJustPressed = false;
      return;
    }

    if (this.screen === 'gameover') {
      if (this.victory) {
        animateCharacterRig(this.playerRig, 'emote', this.elapsed, 0, false, false, 'default_dance', dt);
        this.victoryConfettiTimer -= dt;
        if (this.victoryConfettiTimer <= 0) {
          this.victoryConfettiTimer = 0.6;
          this.spawnVictoryFireworks(this.px, this.py + 2.4, this.pz);
        }
        const camAng = this.elapsed * 0.55;
        const dist = 4.2;
        const rightX = Math.cos(camAng);
        const rightZ = -Math.sin(camAng);
        this.worldCam.position.set(
          this.px + Math.sin(camAng) * dist + rightX * 0.85,
          this.py + 1.85,
          this.pz + Math.cos(camAng) * dist + rightZ * 0.85
        );
        this.worldCam.lookAt(this.px + rightX * 1.1, this.py + 1.05, this.pz + rightZ * 1.1);
      } else {
        if (this.deathBeamTimer > 0) {
          const prev = this.deathBeamTimer;
          this.deathBeamTimer = Math.max(0, this.deathBeamTimer - dt);
          if (prev > 0 && this.deathBeamTimer <= 0) {
            this.emitHudNow();
          }
        }
        if (this.playerRig.root.visible) {
          animateCharacterRig(this.playerRig, 'defeat', this.elapsed, 0, false, false, null, dt);
        }
        const camAng = this.elapsed * 0.72;
        const dist = this.deathBeamTimer > 0 ? 4.3 : 5.2;
        this.worldCam.position.set(this.px + Math.sin(camAng) * dist, this.py + 2.4, this.pz + Math.cos(camAng) * dist);
        this.worldCam.lookAt(this.px, this.py + 1.5, this.pz);
      }
      this.updateEliminationDrones(dt);
      this.updateParticles(dt);
      return;
    }

    // Active Match ('dropping' or 'playing')
    this.matchTime += dt;

    if (this.activeGameMode === 'arena_1v1') {
      // Handle clean normal respawns in 1v1 Arena (cancel active drone & fully reset actor state)
      if (this.arenaRespawnP1 > 0) {
        this.arenaRespawnP1 -= dt;
        if (this.arenaRespawnP1 <= 0) {
          this.cancelEliminationDroneForRig(this.playerRig);
          this.pAlive = true;
          this.pHealth = 100;
          this.pShield = 100;
          this.px = this.twoPlayerMode ? -4.5 : 0;
          this.py = ARENA_FLOOR_Y;
          this.pz = 12;
          this.pvx = this.pvy = this.pvz = 0;
          this.pYaw = 0;
          this.pPitch = 0.06;
          this.pGrounded = true;
          this.pFallImmune = false;
          this.pRidingRocketId = null;
          this.p1Downed = false;
          this.p1BleedOut = 0;
          this.p1ReviveProgress = 0;
          this.pRecoilPitch = 0;
          this.pRecoilYaw = 0;
          this.clearGrapple(false);
          this.pBoogieTimer = 0;
          this.pHitFlashTimer = 0;
          this.damageFlashTimer = 0;
          this.isReloading = false;
          this.isUsingConsumable = false;
          this.buildMode = false;
          this.buildPreviewGroup.visible = false;
          this.buildPreviewInitialized = false;
          this.burstRemaining = 0;
          this.pShootTimer = 0;
          this.stopEmote();
          this.materials = { wood: 999, stone: 999, metal: 999 };
          this.playerRig.root.position.set(this.px, this.py, this.pz);
          this.playerRig.root.rotation.y = this.pYaw + Math.PI;
          this.playerRig.root.scale.setScalar(1);
          this.playerRig.root.visible = true;
          this.playerRig.shadowDisc.visible = true;
          this.playerRig.heldWeaponGroup.visible = true;
          this.playerRig.poseInitialized = false;
          animateCharacterRig(this.playerRig, 'idle', 0, 0, true);
          this.refreshHeldWeaponMesh();
          this.spawnBlueTeleportParticles(this.px, this.py + 0.4, this.pz, 14);
        }
      }
      if (this.twoPlayerMode && this.arenaRespawnP2 > 0) {
        this.arenaRespawnP2 -= dt;
        if (this.arenaRespawnP2 <= 0) {
          this.cancelEliminationDroneForRig(this.p2Rig);
          this.p2Alive = true;
          this.p2Downed = false;
          this.p2BleedOut = 0;
          this.p2ReviveProgress = 0;
          this.p2RecoilPitch = 0;
          this.p2RecoilYaw = 0;
          this.clearGrapple(true);
          this.p2Health = 100;
          this.p2Shield = 100;
          this.p2x = 4.5;
          this.p2y = ARENA_FLOOR_Y;
          this.p2z = 12;
          this.p2vx = this.p2vy = this.p2vz = 0;
          this.p2Yaw = 0;
          this.p2Pitch = 0.06;
          this.p2Grounded = true;
          this.p2FallImmune = false;
          this.p2RidingRocketId = null;
          this.p2RidingVehicleId = null;
          this.p2ActiveVehicleId = null;
          this.p2BoogieTimer = 0;
          this.p2HitFlashTimer = 0;
          this.p2DamageFlashTimer = 0;
          this.p2IsReloading = false;
          this.p2IsUsingConsumable = false;
          this.p2BuildMode = false;
          this.p2BuildPreviewGroup.visible = false;
          this.p2BuildPreviewInitialized = false;
          this.p2ShootTimer = 0;
          this.stopP2Emote();
          this.p2Materials = { wood: 999, stone: 999, metal: 999 };
          this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
          this.p2Rig.root.rotation.y = this.p2Yaw + Math.PI;
          this.p2Rig.root.scale.setScalar(1);
          this.p2Rig.root.visible = true;
          this.p2Rig.shadowDisc.visible = true;
          this.p2Rig.heldWeaponGroup.visible = true;
          this.p2Rig.poseInitialized = false;
          animateCharacterRig(this.p2Rig, 'idle', 0, 0, true);
          this.refreshP2HeldWeaponMesh();
          this.spawnBlueTeleportParticles(this.p2x, this.p2y + 0.4, this.p2z, 14);
        }
      }
      for (const ep of this.extraPlayers) {
        if (ep.slotNum <= splitCount && ep.respawnTimer > 0) {
          ep.respawnTimer -= dt;
          if (ep.respawnTimer <= 0) {
            this.cancelEliminationDroneForRig(ep.rig);
            ep.alive = true;
            ep.health = 100;
            ep.shield = 100;
            ep.x = ep.slotNum === 3 ? -4.5 : 4.5;
            ep.y = ARENA_FLOOR_Y;
            ep.z = -12;
            ep.vx = ep.vy = ep.vz = 0;
            ep.yaw = Math.PI;
            ep.pitch = 0.06;
            ep.grounded = true;
            ep.materials = { wood: 999, stone: 999, metal: 999 };
            ep.rig.root.position.set(ep.x, ep.y, ep.z);
            ep.rig.root.rotation.y = ep.yaw + Math.PI;
            ep.rig.root.scale.setScalar(1);
            ep.rig.root.visible = true;
            ep.rig.shadowDisc.visible = true;
            ep.rig.heldWeaponGroup.visible = true;
            ep.rig.poseInitialized = false;
            animateCharacterRig(ep.rig, 'idle', 0, 0, true);
            this.refreshExtraPlayerHeldWeaponMesh(ep);
            this.spawnBlueTeleportParticles(ep.x, ep.y + 0.4, ep.z, 14);
          }
        }
      }
      if (!this.twoPlayerMode && this.arenaRespawnBot > 0) {
        this.arenaRespawnBot -= dt;
        if (this.arenaRespawnBot <= 0 && this.bots[0]) {
          const b = this.bots[0];
          this.cancelEliminationDroneForRig(b.rig);
          b.alive = true;
          b.health = 100;
          b.shield = 100;
          b.x = 0;
          b.y = ARENA_FLOOR_Y;
          b.z = -10;
          b.vx = b.vy = b.vz = 0;
          b.grounded = true;
          b.boogieTimer = 0;
          b.hitFlashTimer = 0;
          b.shootTimer = 0;
          b.reloadTimer = 0;
          b.fireCooldown = 1.0;
          b.state = 'ENGAGING';
          b.rig.root.position.set(b.x, b.y, b.z);
          b.rig.root.scale.setScalar(1);
          b.rig.root.visible = true;
          b.rig.shadowDisc.visible = true;
          b.rig.heldWeaponGroup.visible = true;
          b.rig.poseInitialized = false;
          animateCharacterRig(b.rig, 'idle', 0, 0, true);
          this.spawnBlueTeleportParticles(b.x, b.y + 0.4, b.z, 12);
        }
      }
    } else {
      if (this.activeGameMode === 'island') {
        this.stepBattleBusAndBotDrops(dt);
      }

      // Storm progression (disabled in sandbox, accelerated in zone_wars)
      if (this.activeGameMode !== 'sandbox') {
        const stormStepDt = this.activeGameMode === 'zone_wars' ? dt * 2.1 : dt;
        this.storm = stepStorm(this.storm, stormStepDt);
        if (this.storm.isShrinking && !this.prevStormShrinking) {
          this.showEventBanner(`STORM PHASE ${this.storm.phaseIndex + 1} CLOSING IN!`);
        }
        this.prevStormShrinking = this.storm.isShrinking;
        this.stormMesh.visible = true;
        this.stormMesh.position.set(this.storm.currentX, -12, this.storm.currentZ);
        this.stormMesh.scale.set(this.storm.currentRadius, 240, this.storm.currentRadius);
      } else {
        this.stormMesh.visible = false;
      }

      // Supply Drop periodic spawn
      this.supplyDropTimer -= dt;
      if (this.supplyDropTimer <= 0 && this.supplyDrops.length < 3) {
        this.supplyDropTimer = 34;
        this.spawnSupplyDrop();
        this.showEventBanner('SUPPLY DROP INBOUND — CHECK MINIMAP!');
      }
      this.updateSupplyDrops(dt);
    }
    for (const v of this.vehicles) {
      v.prevX = v.x;
      v.prevY = v.y;
      v.prevZ = v.z;
      v.prevYaw = v.yaw;
      v.prevPitch = v.pitch;
      v.prevRoll = v.roll;
      v.prevSpeed = v.speed;
      v.prevSuspensionY = v.suspensionY;
    }

    this.updateLaunchPads(dt);
    this.updateGrappleReel(false, dt);
    this.updateGrappleReel(true, dt);

    // Player 1 physics & actions
    if (this.screen === 'dropping') {
      this.editPrompt = null;
      this.updatePlayerDropping(dt);
    } else if (this.pAlive) {
      this.updatePlayerGrounded(dt);
      this.updatePlayerActions(dt);
      this.checkAutoPickups();
      const editSt = !this.p1Downed ? this.raycastPlacedStructure(this.worldCam, 8.5) : null;
      this.editPrompt = editSt
        ? `[${formatKeyCodeLabel(this.keybind('edit'))}] Edit ${getBuildEditLabel(editSt.piece, cycleBuildEditState(editSt.piece, editSt.editState))}`
        : null;
    } else {
      this.editPrompt = null;
    }

    // Player 2 Split-Screen physics & actions
    if (this.twoPlayerMode && this.p2Alive) {
      if (this.p2OnBus) {
        this.applyP2CameraLook(dt);
        this.updateBusOrbitCamera(this.p2Cam, this.p2Yaw, this.p2Pitch);
      } else {
        this.updatePlayer2(dt, true);
        this.updatePlayer2Camera(dt);
      }
    }

    // Player 3 & 4 Split-Screen physics & actions
    for (const ep of this.extraPlayers) {
      if (ep.slotNum > splitCount || !ep.alive) continue;
      if (ep.onBus) {
        if (ep.gamepadSnap.connected) {
          const sens = 2.4 * this.settings.sensitivity;
          ep.yaw -= ep.gamepadSnap.lookRight * sens * dt;
          ep.pitch = THREE.MathUtils.clamp(ep.pitch + ep.gamepadSnap.lookDown * sens * 0.72 * dt, -0.65, 0.75);
        }
        this.updateBusOrbitCamera(ep.cam, ep.yaw, ep.pitch);
      } else {
        this.updateExtraPlayer(ep, dt, true);
        this.updateExtraPlayerCamera(ep, dt);
      }
    }

    // Duos DBNO bleed-out & partner revive progression (Classic & Canyon Island)
    const duosActive = this.twoPlayerMode && this.activeGameMode !== 'arena_1v1' && this.screen === 'playing';
    if (duosActive) {
      const distPartners = Math.hypot(this.px - this.p2x, this.pz - this.p2z);
      const inReviveRange = distPartners <= DUO_REVIVE_RANGE && Math.abs(this.py - this.p2y) <= 2.6;
      const p2HoldRevive = this.keys.has('Period') || this.p2GamepadSnap.interactHeld;
      const p1HoldRevive = this.keys.has(this.keybind('interact')) || this.touchInput.interactHeld;

      if (this.pAlive && this.p1Downed) {
        const rev1 = this.p2Alive && !this.p2Downed && !this.p2OnBus && !this.p2Dropping && inReviveRange && p2HoldRevive;
        const st = stepDownedState(
          {
            downed: true,
            bleedOut: this.p1BleedOut,
            reviveProgress: this.p1ReviveProgress,
            health: this.pHealth,
          },
          rev1,
          dt
        );
        this.p1BleedOut = st.bleedOut;
        this.p1ReviveProgress = st.reviveProgress;
        if (st.revived) {
          this.p1Downed = false;
          this.pHealth = DUO_REVIVE_HEALTH;
          this.p1BleedOut = 0;
          this.p1ReviveProgress = 0;
          this.audio.playReviveComplete();
          this.spawnParticles(this.px, this.py + 1.0, this.pz, 0x4ade80, 16);
          this.showEventBanner('PLAYER 1 REVIVED!');
        } else if (st.bledOut) {
          this.p1Downed = false;
          this.pAlive = false;
          this.pHealth = 0;
          this.pushKillFeed('Bleed Out', 'Player 1', 'Downed', true);
          this.spawnEliminationDrone(this.px, this.py, this.pz, this.playerRig, true);
          if (!this.p2Alive) {
            const aliveBots = this.bots.filter((b) => b.alive).length;
            this.finishMatch(false, aliveBots + 1);
          } else {
            this.showEventBanner('PLAYER 1 ELIMINATED!');
          }
        }
      } else {
        this.p1ReviveProgress = 0;
      }

      if (this.p2Alive && this.p2Downed) {
        const rev2 = this.pAlive && !this.p1Downed && inReviveRange && p1HoldRevive;
        const st = stepDownedState(
          {
            downed: true,
            bleedOut: this.p2BleedOut,
            reviveProgress: this.p2ReviveProgress,
            health: this.p2Health,
          },
          rev2,
          dt
        );
        this.p2BleedOut = st.bleedOut;
        this.p2ReviveProgress = st.reviveProgress;
        if (st.revived) {
          this.p2Downed = false;
          this.p2Health = DUO_REVIVE_HEALTH;
          this.p2BleedOut = 0;
          this.p2ReviveProgress = 0;
          this.audio.playReviveComplete();
          this.spawnParticles(this.p2x, this.p2y + 1.0, this.p2z, 0x4ade80, 16);
          this.showEventBanner('PLAYER 2 REVIVED!');
        } else if (st.bledOut) {
          this.p2Downed = false;
          this.p2Alive = false;
          this.p2Health = 0;
          this.pushKillFeed('Bleed Out', 'Player 2', 'Downed', true);
          this.spawnEliminationDrone(this.p2x, this.p2y, this.p2z, this.p2Rig, true);
          if (!this.pAlive) {
            const aliveBots = this.bots.filter((b) => b.alive).length;
            this.finishMatch(false, aliveBots + 1);
          } else {
            this.showEventBanner('PLAYER 2 ELIMINATED!');
          }
        }
      } else {
        this.p2ReviveProgress = 0;
      }
    } else {
      this.p1ReviveProgress = 0;
      this.p2ReviveProgress = 0;
    }

    // Online Cross-Play Duos DBNO / Revive / Reboot Van handling
    const onlineDuosActive = this.isOnlineDuos() && this.screen === 'playing';
    if (onlineDuosActive) {
      const partner = this.getOnlineDuoPartner();
      const p1HoldInteract = this.keys.has(this.keybind('interact')) || this.touchInput.interactHeld;

      // Local player bleed-out when downed online
      if (this.pAlive && this.p1Downed) {
        const st = stepDownedState(
          { downed: true, bleedOut: this.p1BleedOut, reviveProgress: this.p1ReviveProgress, health: this.pHealth },
          false,
          dt
        );
        this.p1BleedOut = st.bleedOut;
        if (st.bledOut) {
          this.p1Downed = false;
          this.pAlive = false;
          this.pHealth = 0;
          this.p1RebootCard = { x: this.px, y: this.py, z: this.pz, active: true };
          this.pushKillFeed('Bleed Out', netClient.getSnapshot().profile?.displayName ?? 'You', 'Downed', true);
          this.spawnEliminationDrone(this.px, this.py, this.pz, this.playerRig, true);
          if (!partner || !partner.alive) {
            const aliveBots = this.bots.filter((b) => b.alive).length;
            this.finishMatch(false, aliveBots + 1);
          } else {
            this.showEventBanner('ELIMINATED — PARTNER CAN REBOOT YOU!');
          }
        }
      }

      // Hold E / mobile LOOT near downed online Duo partner to revive them
      if (this.pAlive && !this.p1Downed && partner && partner.alive && partner.downed && p1HoldInteract) {
        const distP = Math.hypot(this.px - partner.x, this.pz - partner.z);
        if (distP <= DUO_REVIVE_RANGE && Math.abs(this.py - partner.y) <= 2.8) {
          if (this.onlineReviveTargetId !== partner.id) {
            this.onlineReviveTargetId = partner.id;
            this.onlineReviveProgress = 0;
          }
          this.onlineReviveProgress = Math.min(1, this.onlineReviveProgress + dt / DUO_REVIVE_DURATION);
          this.onlineReviveSendAccum += dt;
          if (this.onlineReviveProgress >= 1) {
            netClient.sendReviveEvent(partner.id, 1, true);
            partner.downed = false;
            partner.health = DUO_REVIVE_HEALTH;
            this.onlineReviveTargetId = null;
            this.onlineReviveProgress = 0;
            this.onlineReviveSendAccum = 0;
            this.audio.playReviveComplete();
            this.spawnParticles(partner.x, partner.y + 1.0, partner.z, 0x4ade80, 14);
            this.showEventBanner(`REVIVED ${partner.name.toUpperCase()}!`);
          } else if (this.onlineReviveSendAccum >= 0.12) {
            this.onlineReviveSendAccum = 0;
            netClient.sendReviveEvent(partner.id, this.onlineReviveProgress, false);
          }
        } else {
          if (this.onlineReviveTargetId) {
            netClient.sendReviveEvent(this.onlineReviveTargetId, 0, false);
          }
          this.onlineReviveTargetId = null;
          this.onlineReviveProgress = 0;
        }
      } else {
        if (this.onlineReviveTargetId) {
          netClient.sendReviveEvent(this.onlineReviveTargetId, 0, false);
          this.onlineReviveTargetId = null;
        }
        this.onlineReviveProgress = 0;
        this.onlineReviveSendAccum = 0;
      }

      // Hold E / mobile LOOT at any Reboot Van to bring back eliminated online Duo partner
      if (this.pAlive && !this.p1Downed && partner && !partner.alive && partner.rebootCardActive && this.rebootVans.length > 0) {
        const nearVan = this.rebootVans.find((rv) => Math.hypot(rv.x - this.px, rv.z - this.pz) <= REBOOT_VAN_RANGE);
        if (nearVan && p1HoldInteract) {
          this.onlineRebootHold += dt;
          if (this.onlineRebootHold >= REBOOT_VAN_HOLD_SECONDS) {
            this.onlineRebootHold = 0;
            const rx = nearVan.x + 2.8;
            const rz = nearVan.z;
            const ry = groundHeightAt(rx, rz, this.activeMapId);
            netClient.sendRebootEvent(partner.id, rx, ry, rz);
            partner.alive = true;
            partner.downed = false;
            partner.rebootCardActive = false;
            this.rebootsDone += 1;
            this.audio.playReviveComplete();
            this.spawnBlueTeleportParticles(rx, ry + 1.0, rz, 18);
            this.showEventBanner(`REBOOTED ${partner.name.toUpperCase()}!`);
          }
        } else {
          this.onlineRebootHold = 0;
        }
      } else {
        this.onlineRebootHold = 0;
      }
    } else {
      this.onlineReviveTargetId = null;
      this.onlineReviveProgress = 0;
      this.onlineRebootHold = 0;
    }

    // Drive procedural PS1 vehicle engine audio loop
    const audVeh = this.activeVehicleId
      ? this.vehicles.find((veh) => veh.id === this.activeVehicleId)
      : this.p2ActiveVehicleId
        ? this.vehicles.find((veh) => veh.id === this.p2ActiveVehicleId)
        : undefined;
    if (audVeh && this.screen === 'playing') {
      const spec = VEHICLE_SPECS[audVeh.kind];
      this.audio.setVehicleAudioState(true, audVeh.kind, Math.min(1, Math.abs(audVeh.speed) / spec.maxSpeed), audVeh.boosting);
    } else {
      this.audio.setVehicleAudioState(false);
    }

    // Infinite mats in Sandbox
    if (this.activeGameMode === 'sandbox') {
      this.materials.wood = 999;
      this.materials.stone = 999;
      this.materials.metal = 999;
    }

    // Team Rumble / Gun Game respawn timer for player
    if (this.pRespawnTimer > 0 && !this.pAlive && (this.activeGameMode === 'team_rumble' || this.activeGameMode === 'gun_game')) {
      this.pRespawnTimer = Math.max(0, this.pRespawnTimer - dt);
      if (this.pRespawnTimer <= 0) {
        this.cancelEliminationDroneForRig(this.playerRig);
        this.pAlive = true;
        this.p1Downed = false;
        this.pHealth = 100;
        this.pShield = this.activeGameMode === 'gun_game' ? 50 : 100;
        this.pvx = this.pvy = this.pvz = 0;
        const rx = this.storm.currentX + (Math.random() - 0.5) * 44;
        const rz = this.storm.currentZ + (Math.random() - 0.5) * 44;
        this.px = THREE.MathUtils.clamp(rx, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
        this.pz = THREE.MathUtils.clamp(rz, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
        this.py = Math.max(WATER_LEVEL + 0.5, groundHeightAt(this.px, this.pz, this.activeMapId));
        this.pGrounded = true;
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        this.playerRig.root.scale.setScalar(1);
        this.playerRig.root.visible = true;
        this.playerRig.shadowDisc.visible = true;
        this.playerRig.heldWeaponGroup.visible = true;
        this.playerRig.poseInitialized = false;
        animateCharacterRig(this.playerRig, 'idle', 0, 0, true);
        if (this.activeGameMode === 'gun_game') this.equipGunGameWeapon(this.gunGameLevel);
        this.spawnBlueTeleportParticles(this.px, this.py + 0.8, this.pz, 14);
        this.showEventBanner('REDEPLOYED!');
      }
    }
    if (this.activeGameMode === 'team_rumble' || this.activeGameMode === 'gun_game') {
      for (const ep of this.extraPlayers) {
        if (ep.slotNum <= splitCount && !ep.alive && ep.respawnTimer > 0) {
          ep.respawnTimer = Math.max(0, ep.respawnTimer - dt);
          if (ep.respawnTimer <= 0) {
            this.cancelEliminationDroneForRig(ep.rig);
            ep.alive = true;
            ep.health = 100;
            ep.shield = 100;
            ep.vx = ep.vy = ep.vz = 0;
            const rx = this.storm.currentX + (Math.random() - 0.5) * 44;
            const rz = this.storm.currentZ + (Math.random() - 0.5) * 44;
            ep.x = THREE.MathUtils.clamp(rx, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
            ep.z = THREE.MathUtils.clamp(rz, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
            ep.y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(ep.x, ep.z, this.activeMapId));
            ep.grounded = true;
            ep.rig.root.position.set(ep.x, ep.y, ep.z);
            ep.rig.root.scale.setScalar(1);
            ep.rig.root.visible = true;
            ep.rig.shadowDisc.visible = true;
            ep.rig.heldWeaponGroup.visible = true;
            ep.rig.poseInitialized = false;
            animateCharacterRig(ep.rig, 'idle', 0, 0, true);
            this.spawnBlueTeleportParticles(ep.x, ep.y + 0.8, ep.z, 14);
          }
        }
      }
    }

    // Duos Reboot Van hold-to-reboot partner
    if (this.twoPlayerMode && this.activeGameMode !== 'arena_1v1' && this.rebootVans.length > 0) {
      if (this.pAlive && !this.p2Alive && this.p2RebootCard?.active) {
        const nearVan = this.rebootVans.find((rv) => Math.hypot(rv.x - this.px, rv.z - this.pz) <= REBOOT_VAN_RANGE);
        if (nearVan && (this.keys.has(this.keybind('interact')) || this.touchInput.interactHeld)) {
          this.p1RebootHold += dt;
          if (this.p1RebootHold >= REBOOT_VAN_HOLD_SECONDS) {
            this.p1RebootHold = 0;
            this.cancelEliminationDroneForRig(this.p2Rig);
            this.p2RebootCard = null;
            this.p2Alive = true;
            this.p2Downed = false;
            this.p2Health = 100;
            this.p2Shield = 0;
            this.p2vx = this.p2vy = this.p2vz = 0;
            this.p2x = nearVan.x + 2.8;
            this.p2z = nearVan.z;
            this.p2y = groundHeightAt(this.p2x, this.p2z, this.activeMapId);
            this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
            this.p2Rig.root.scale.setScalar(1);
            this.p2Rig.root.visible = true;
            this.p2Rig.shadowDisc.visible = true;
            this.p2Rig.heldWeaponGroup.visible = true;
            this.p2Rig.poseInitialized = false;
            animateCharacterRig(this.p2Rig, 'idle', 0, 0, true);
            this.rebootsDone += 1;
            this.audio.playReviveComplete();
            this.spawnBlueTeleportParticles(this.p2x, this.p2y + 1.0, this.p2z, 22);
            this.showEventBanner('PLAYER 2 REBOOTED!');
          }
        } else {
          this.p1RebootHold = 0;
        }
      } else {
        this.p1RebootHold = 0;
      }

      if (this.p2Alive && !this.pAlive && this.p1RebootCard?.active) {
        const nearVan2 = this.rebootVans.find((rv) => Math.hypot(rv.x - this.p2x, rv.z - this.p2z) <= REBOOT_VAN_RANGE);
        if (nearVan2 && (this.keys.has('Period') || this.p2GamepadSnap.interactHeld)) {
          this.p2RebootHold += dt;
          if (this.p2RebootHold >= REBOOT_VAN_HOLD_SECONDS) {
            this.p2RebootHold = 0;
            this.cancelEliminationDroneForRig(this.playerRig);
            this.p1RebootCard = null;
            this.pAlive = true;
            this.p1Downed = false;
            this.pHealth = 100;
            this.pShield = 0;
            this.pvx = this.pvy = this.pvz = 0;
            this.px = nearVan2.x - 2.8;
            this.pz = nearVan2.z;
            this.py = groundHeightAt(this.px, this.pz, this.activeMapId);
            this.playerRig.root.position.set(this.px, this.py, this.pz);
            this.playerRig.root.scale.setScalar(1);
            this.playerRig.root.visible = true;
            this.playerRig.shadowDisc.visible = true;
            this.playerRig.heldWeaponGroup.visible = true;
            this.playerRig.poseInitialized = false;
            animateCharacterRig(this.playerRig, 'idle', 0, 0, true);
            this.rebootsDone += 1;
            this.audio.playReviveComplete();
            this.spawnBlueTeleportParticles(this.px, this.py + 1.0, this.pz, 22);
            this.showEventBanner('PLAYER 1 REBOOTED!');
          }
        } else {
          this.p2RebootHold = 0;
        }
      } else {
        this.p2RebootHold = 0;
      }
    }

    // Update bots & respawn dead bots in Team Rumble / Gun Game
    if (this.activeGameMode === 'team_rumble' || this.activeGameMode === 'gun_game') {
      for (const b of this.bots) {
        if (!b.alive) {
          b.respawnTimer = (b.respawnTimer ?? 3.0) - dt;
          if (b.respawnTimer <= 0) {
            this.cancelEliminationDroneForRig(b.rig);
            b.alive = true;
            b.health = 100;
            b.shield = this.activeGameMode === 'gun_game' ? 50 : 75;
            b.vx = b.vy = b.vz = 0;
            b.grounded = true;
            b.state = 'EXPLORING';
            const ang = Math.random() * Math.PI * 2;
            const r = 28 + Math.random() * 52;
            b.x = THREE.MathUtils.clamp(this.storm.currentX + Math.cos(ang) * r, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
            b.z = THREE.MathUtils.clamp(this.storm.currentZ + Math.sin(ang) * r, -ISLAND_HALF_SIZE + 25, ISLAND_HALF_SIZE - 25);
            b.y = Math.max(WATER_LEVEL + 0.5, groundHeightAt(b.x, b.z, this.activeMapId));
            b.rig.root.position.set(b.x, b.y, b.z);
            b.rig.root.scale.setScalar(1);
            b.rig.root.visible = true;
            b.rig.shadowDisc.visible = true;
            b.rig.heldWeaponGroup.visible = true;
            b.rig.poseInitialized = false;
            animateCharacterRig(b.rig, 'idle', 0, 0, true);
          }
        }
      }
    }

    // Storm damage to players (Island/ZoneWars/Rumble/GunGame modes only)
    if (this.activeGameMode !== 'arena_1v1' && this.activeGameMode !== 'sandbox') {
      if (this.pAlive && this.screen === 'playing' && isInsideStorm(this.px, this.pz, this.storm)) {
        this.stormDamageAccum += this.storm.damagePerSec * dt;
        if (this.stormDamageAccum >= 1) {
          const tickDmg = Math.floor(this.stormDamageAccum);
          this.stormDamageAccum -= tickDmg;
          this.damagePlayer(tickDmg, 'The Storm', 'Storm', false);
        }
      }
      if (this.twoPlayerMode && this.p2Alive && !this.p2OnBus && !this.p2Dropping && isInsideStorm(this.p2x, this.p2z, this.storm)) {
        this.p2StormDamageAccum += this.storm.damagePerSec * dt;
        if (this.p2StormDamageAccum >= 1) {
          const tickDmg = Math.floor(this.p2StormDamageAccum);
          this.p2StormDamageAccum -= tickDmg;
          this.damageP2(tickDmg, 'The Storm', 'Storm');
        }
      }
      for (const ep of this.extraPlayers) {
        if (ep.slotNum <= splitCount && ep.alive && !ep.onBus && !ep.dropping && isInsideStorm(ep.x, ep.z, this.storm)) {
          ep.stormDamageAccum += this.storm.damagePerSec * dt;
          if (ep.stormDamageAccum >= 1) {
            const tickDmg = Math.floor(ep.stormDamageAccum);
            ep.stormDamageAccum -= tickDmg;
            this.damageExtraPlayer(ep, tickDmg, 'The Storm', 'Storm');
          }
        }
      }
    }

    // Update world entities
    this.updateChests(dt);
    this.updatePickups(dt);
    this.updateHarvestableShakes(dt);
    this.updateProjectiles(dt);
    this.updateTracers(dt);
    this.updateEliminationDrones(dt);
    this.updateParticles(dt);
    this.updateDamageNumbers(dt);
    this.updateBossVaultAndFX(dt);
    this.updateBots(dt);
    this.sendLocalNetState(dt);
    this.updateRemotePeers(dt);
    if (this.spectatingActive) {
      const aliveSpec = this.bots.filter((b) => b.alive);
      if (aliveSpec.length > 0) {
        const target = aliveSpec[this.spectateIndex % aliveSpec.length];
        const orbitAng = target.yaw + Math.PI;
        const desiredPos = _v1.set(
          target.x + Math.sin(orbitAng) * 5.2,
          target.y + 3.0,
          target.z + Math.cos(orbitAng) * 5.2
        );
        this.worldCam.position.lerp(desiredPos, Math.min(1, dt * 8));
        this.worldCam.lookAt(target.x, target.y + 1.4, target.z);
        this.skyDome.position.copy(this.worldCam.position);
      }
    } else if (this.pAlive || !this.twoPlayerMode) {
      this.updateThirdPersonCamera(dt);
    } else if (this.p2Alive) {
      this.worldCam.position.copy(this.p2Cam.position);
      this.worldCam.quaternion.copy(this.p2Cam.quaternion);
    }

    // Check match victory/defeat by mode
    if (this.activeGameMode === 'team_rumble') {
      if (this.teamBlueScore >= TEAM_RUMBLE_GOAL) this.finishMatch(true, 1);
      else if (this.teamRedScore >= TEAM_RUMBLE_GOAL) this.finishMatch(false, 2);
    } else if (this.activeGameMode === 'gun_game') {
      if (this.gunGameLevel >= GUN_GAME_LADDER.length) this.finishMatch(true, 1);
    } else if (this.activeGameMode === 'island' || this.activeGameMode === 'zone_wars') {
      const aliveBots = this.bots.filter((b) => b.alive).length;
      const extraAlive = this.extraPlayers.filter((ep) => ep.slotNum <= splitCount && ep.alive).length;
      if (this.isOnlineDuos()) {
        const myTeam = netClient.getMyTeamId();
        let partnerAlive = false;
        let enemyPeersAlive = 0;
        for (const peer of this.remotePeers.values()) {
          const isMate = isFriendlyOnlineTarget('island_duos', myTeam, peer.teamId) || netClient.isTeammate(peer.id);
          if (isMate) {
            if (peer.alive) partnerAlive = true;
          } else if (peer.alive) {
            enemyPeersAlive += 1;
          }
        }
        const enemiesAlive = aliveBots + enemyPeersAlive;
        const aliveTotal = enemiesAlive + (this.pAlive ? 1 : 0) + (partnerAlive ? 1 : 0);
        const outcome = computeOnlineDuoOutcome(this.pAlive, partnerAlive, enemiesAlive);
        if (outcome !== 'ongoing' && !this.spectatingActive) {
          this.finishMatch(outcome === 'victory', aliveTotal);
        }
      } else {
        const playerTeamAlive = this.twoPlayerMode ? this.pAlive || this.p2Alive || extraAlive > 0 : this.pAlive;
        const aliveTotal = aliveBots + (this.pAlive ? 1 : 0) + (this.twoPlayerMode && this.p2Alive ? 1 : 0) + extraAlive;
        const outcome = checkMatchOutcome(playerTeamAlive, aliveBots + (playerTeamAlive ? 1 : 0));
        if (outcome !== 'ongoing' && !this.spectatingActive) {
          this.finishMatch(outcome === 'victory', aliveTotal);
        }
      }
    }

    this.justPressed.clear();
    this.mouseLeftJustPressed = false;
    this.touchJumpQueued = false;
    this.touchCrouchQueued = false;
    this.touchFireQueued = false;
    this.throttleHudEmit(dt);
  }

  private updatePlayerWaitingOrGrounded(dt: number): void {
    this.updatePlayerGrounded(dt);
  }

  private updateBusOrbitCamera(cam: THREE.PerspectiveCamera, yaw: number, pitch: number): void {
    const busCamDist = 42.0;
    const busPitch = THREE.MathUtils.clamp(pitch, -0.65, 0.75);
    const camOffX = Math.sin(yaw) * Math.cos(busPitch) * busCamDist;
    const camOffY = Math.sin(busPitch) * busCamDist + 18.0;
    const camOffZ = Math.cos(yaw) * Math.cos(busPitch) * busCamDist;
    cam.position.set(
      this.busGroup.position.x + camOffX,
      this.busGroup.position.y + camOffY,
      this.busGroup.position.z + camOffZ
    );
    cam.lookAt(
      this.busGroup.position.x - camOffX * 0.35,
      this.busGroup.position.y - 10.0,
      this.busGroup.position.z - camOffZ * 0.35
    );
  }

  private getAimAssistTargets(): Array<{ x: number; y: number; z: number }> {
    const out: Array<{ x: number; y: number; z: number }> = [];
    for (const b of this.bots) {
      if (b.alive && b.state !== 'WAITING') {
        out.push({ x: b.x, y: b.y + 1.25, z: b.z });
      }
    }
    return out;
  }

  private applyArrowCameraLook(dt: number): void {
    if (this.emoteWheelOpen) return;
    if (this.touchActive && (Math.abs(this.touchLookPendingYaw) > 0 || Math.abs(this.touchLookPendingPitch) > 0)) {
      const smooth = stepSmoothedTouchLook(this.touchLookPendingYaw, this.touchLookPendingPitch, dt);
      this.touchLookPendingYaw = smooth.remYaw;
      this.touchLookPendingPitch = smooth.remPitch;
      if (this.screen === 'playing' && this.settings.aimAssist !== false && !this.buildMode) {
        const sensNorm = Math.max(0.2, 2.4 * this.settings.sensitivity * (this.isScopedNow() ? 0.45 : 1.0));
        const synthRight = THREE.MathUtils.clamp(-smooth.applyYaw / Math.max(0.001, sensNorm * dt), -1, 1);
        const synthDown = THREE.MathUtils.clamp(smooth.applyPitch / Math.max(0.001, sensNorm * 0.72 * dt), -1, 1);
        const aa = applyControllerAimAssist({
          lookRight: synthRight,
          lookDown: synthDown,
          yaw: this.pYaw,
          pitch: this.pPitch,
          originX: this.px,
          originY: this.py + 1.5,
          originZ: this.pz,
          targets: this.getAimAssistTargets(),
          isAiming: this.touchInput.aimHeld || this.touchAimToggle,
          dt,
          enabled: true,
        });
        const slowRatioX =
          Math.abs(synthRight) > 0.001
            ? THREE.MathUtils.clamp(Math.abs(aa.lookRight) / Math.abs(synthRight), 0.5, 1.0)
            : 1.0;
        const slowRatioY =
          Math.abs(synthDown) > 0.001
            ? THREE.MathUtils.clamp(Math.abs(aa.lookDown) / Math.abs(synthDown), 0.5, 1.0)
            : 1.0;
        this.pYaw += smooth.applyYaw * slowRatioX + aa.yawPull * 0.65;
        this.pPitch = THREE.MathUtils.clamp(
          this.pPitch - smooth.applyPitch * slowRatioY + aa.pitchPull * 0.65,
          -0.95,
          1.05
        );
      } else {
        this.pYaw += smooth.applyYaw;
        this.pPitch = THREE.MathUtils.clamp(this.pPitch - smooth.applyPitch, -0.95, 1.05);
      }
    }
    if (this.p1GamepadSnap.connected) {
      const sens = 2.4 * this.settings.sensitivity * (this.isScopedNow() ? 0.45 : 1.0);
      const aa = applyControllerAimAssist({
        lookRight: this.p1GamepadSnap.lookRight,
        lookDown: this.p1GamepadSnap.lookDown,
        yaw: this.pYaw,
        pitch: this.pPitch,
        originX: this.px,
        originY: this.py + 1.5,
        originZ: this.pz,
        targets: this.getAimAssistTargets(),
        isAiming: this.p1GamepadSnap.aimHeld,
        dt,
        enabled: this.settings.aimAssist !== false,
      });
      this.pYaw += -aa.lookRight * sens * dt + aa.yawPull;
      this.pPitch = THREE.MathUtils.clamp(this.pPitch + aa.lookDown * sens * 0.72 * dt + aa.pitchPull, -0.95, 1.05);
    }
    const bothOnBus = this.isAllLocalOnBus();
    if (this.twoPlayerMode && this.p2Alive && !bothOnBus) return;
    const turnLeft = this.isArrowLeftPressed() || this.isKeyJPressed();
    const turnRight = this.isArrowRightPressed() || this.isKeyLPressed();
    this.pYaw = stepYawWithArrows(
      this.pYaw,
      turnLeft,
      turnRight,
      dt,
      this.settings.sensitivity,
      this.isScopedNow()
    );
    this.pPitch = stepPitchWithArrows(
      this.pPitch,
      this.isKeyIPressed(),
      this.isKeyKPressed(),
      dt,
      this.settings.sensitivity,
      this.isScopedNow()
    );
  }

  private applyP2CameraLook(dt: number): void {
    if (this.emoteWheelOpen) return;
    const turnLeft = this.isArrowLeftPressed() || this.isKeyJPressed();
    const turnRight = this.isArrowRightPressed() || this.isKeyLPressed();
    const scoped2 = this.isP2ScopedNow();
    this.p2Yaw = stepYawWithArrows(
      this.p2Yaw,
      turnLeft,
      turnRight,
      dt,
      this.settings.sensitivity,
      scoped2
    );
    this.p2Pitch = stepPitchWithArrows(
      this.p2Pitch,
      this.isKeyIPressed(),
      this.isKeyKPressed(),
      dt,
      this.settings.sensitivity,
      scoped2
    );
    if (this.p2GamepadSnap.connected) {
      const sens = 2.4 * this.settings.sensitivity * (scoped2 ? 0.45 : 1.0);
      const aa = applyControllerAimAssist({
        lookRight: this.p2GamepadSnap.lookRight,
        lookDown: this.p2GamepadSnap.lookDown,
        yaw: this.p2Yaw,
        pitch: this.p2Pitch,
        originX: this.p2x,
        originY: this.p2y + 1.5,
        originZ: this.p2z,
        targets: this.getAimAssistTargets(),
        isAiming: this.p2GamepadSnap.aimHeld,
        dt,
        enabled: this.settings.aimAssist !== false,
      });
      this.p2Yaw += -aa.lookRight * sens * dt + aa.yawPull;
      this.p2Pitch = THREE.MathUtils.clamp(this.p2Pitch + aa.lookDown * sens * 0.72 * dt + aa.pitchPull, -0.95, 1.05);
    }
  }

  private updatePlayerDropping(dt: number): void {
    this.skydiveElapsed += dt;
    this.applyArrowCameraLook(dt);
    const gY = Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz, this.activeMapId));
    const alt = Math.max(0, this.py - gY);
    if (alt <= GLIDER_AUTO_DEPLOY_ALTITUDE && !this.isGliding && this.pvy < -6) {
      this.isGliding = true;
    }

    const gp1 = this.p1GamepadSnap;
    const fastDive =
      !this.isGliding &&
      (this.keys.has('KeyW') || (gp1.connected && gp1.moveForward > 0.4) || this.touchInput.moveForward > 0.4);
    this.playerRig.glider.visible = this.isGliding;
    const moveSpeed = this.isGliding ? 23.0 : fastDive ? 22.0 : 18.0;
    const fallSpeed = this.isGliding ? -7.2 : fastDive ? -18.8 : -14.0;

    let mx = (gp1.connected ? gp1.moveRight : 0) + this.touchInput.moveRight;
    let mz = (gp1.connected ? -gp1.moveForward : 0) - this.touchInput.moveForward;
    if (this.keys.has('KeyW')) mz -= 1;
    if (this.keys.has('KeyS')) mz += 1;
    if (this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('KeyD')) mx += 1;

    if (Math.hypot(mx, mz) > 0.05) {
      const len = Math.max(1, Math.hypot(mx, mz));
      mx /= len;
      mz /= len;
      const sin = Math.sin(this.pYaw);
      const cos = Math.cos(this.pYaw);
      const wx = mx * cos + mz * sin;
      const wz = -mx * sin + mz * cos;
      this.px += wx * moveSpeed * dt;
      this.pz += wz * moveSpeed * dt;
    }

    // Preserve full ballistic upward arc after hitting a launch pad (matching 1v1 Arena bounce power!)
    if (this.pvy > 0) {
      this.pvy -= 22.0 * dt;
    } else {
      this.pvy = THREE.MathUtils.lerp(this.pvy, fallSpeed, 1 - Math.exp(-4.5 * dt));
    }
    this.py += this.pvy * dt;

    if (!this.isGliding && Math.random() < (fastDive ? 0.65 : 0.35)) {
      this.spawnSkydiveContrail(
        this.px + (Math.random() - 0.5) * 1.1,
        this.py + 0.6,
        this.pz + (Math.random() - 0.5) * 1.1,
        0xe0f2fe
      );
    }

    if (this.worldScene.fog instanceof THREE.Fog) {
      this.worldScene.fog.near = this.renderBudget.dropFogNear;
      this.worldScene.fog.far = this.renderBudget.dropFogFar;
    }

    const landY = Math.max(WATER_LEVEL + 0.1, groundHeightAt(this.px, this.pz, this.activeMapId));
    if (this.py <= landY) {
      this.py = landY;
      this.pvy = 0;
      this.pGrounded = true;
      this.pFallImmune = false;
      this.isGliding = false;
      this.skydiveElapsed = 0;
      this.playerRig.glider.visible = false;
      this.playerRig.heldWeaponGroup.visible = true;
      this.applyQualityFog();
      this.screen = 'playing';
      this.pLandTimer = 0.22;
      this.audio.playFootstep(this.footstepSurfaceAt(this.px, this.pz, this.py));
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw + Math.PI;
    this.playerRig.shadowDisc.visible = false;
    this.playerRig.heldWeaponGroup.visible = false;
    animateCharacterRig(this.playerRig, this.isGliding ? 'fall' : 'skydive', this.elapsed, 0, false, false, null, dt);
  }

  private updateVehicleDriving(dt: number): void {
    const v = this.vehicles.find((veh) => veh.id === this.activeVehicleId);
    if (!v) {
      this.activeVehicleId = null;
      return;
    }

    const gp1 = this.p1GamepadSnap;
    const spec = VEHICLE_SPECS[v.kind];
    const keyThrottle = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const gpThrottle = gp1.connected ? (gp1.fireHeld ? 1 : 0) - (gp1.aimHeld ? 1 : 0) + gp1.moveForward * 0.85 : 0;
    const touchThrottle = this.touchInput.moveForward;
    const throttle = THREE.MathUtils.clamp(keyThrottle !== 0 ? keyThrottle : Math.abs(gpThrottle) > 0.05 ? gpThrottle : touchThrottle, -1, 1);
    const keySteer = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const steer = THREE.MathUtils.clamp(keySteer !== 0 ? keySteer : gp1.connected ? gp1.moveRight : this.touchInput.moveRight, -1, 1);
    const boost =
      (this.keys.has(this.keybind('sprint')) ||
        (!this.twoPlayerMode && this.keys.has('ShiftRight')) ||
        (gp1.connected && gp1.boostHeld) ||
        this.touchInput.boostHeld ||
        this.touchInput.sprintHeld) &&
      throttle > 0.1;
    const inWaterNow = isInWater(v.x, v.z, this.activeMapId);

    const prevYaw = v.yaw;
    const prevSpeed = v.speed;
    const wasGrounded = v.grounded;

    if (wasGrounded) {
      const next = stepVehicleDrive(spec, {
        speed: v.speed,
        yaw: v.yaw,
        throttle,
        steer,
        boost,
        inWater: inWaterNow,
        dt,
      });
      v.speed = next.speed;
      v.yaw = next.yaw;
      v.boosting = boost && v.speed > 4 && !inWaterNow;
    } else {
      // Preserve forward airtime momentum cleanly so motorcycle flips feel effortless & free!
      v.speed *= Math.exp(-0.22 * dt);
      v.boosting = false;
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const dx = fwdX * v.speed * dt;
    const dz = fwdZ * v.speed * dt;

    if (wasGrounded && (this.keys.has(this.keybind('jump')) || (gp1.connected && gp1.jumpJust) || this.touchJumpQueued)) {
      v.vy = spec.jumpVelocity;
      v.grounded = false;
      v.suspensionVel += 2.2;
      if (v.kind === 'motorcycle') {
        this.spawnParticles(v.x, v.y + 0.1, v.z, 0xd6b98c, 6);
      }
    }

    v.vy -= spec.gravity * dt;
    const moveRes = this.moveAndCollideActor(
      v.x,
      v.y,
      v.z,
      dx,
      v.vy * dt,
      dz,
      spec.colliderRadius,
      v.kind === 'pickup' ? 1.8 : 1.5,
      wasGrounded,
      v.id
    );

    // Extra ramp pop when launching fast off a sloped surface/ramp edge!
    if (wasGrounded && !moveRes.grounded && Math.abs(v.speed) > 9.5 && v.vy < 4.5) {
      const pop = Math.min(12.5, Math.abs(v.speed) * (v.kind === 'motorcycle' ? 0.52 : 0.34));
      v.vy = Math.max(v.vy, pop);
    }

    const actualHoriz = Math.hypot(moveRes.x - v.x, moveRes.z - v.z);
    const desiredHoriz = Math.hypot(dx, dz);
    if (desiredHoriz > 0.02 && actualHoriz < desiredHoriz * 0.42) {
      v.speed *= 0.38;
      this.cameraTrauma = Math.min(0.45, this.cameraTrauma + 0.08);
    }

    const bound = ISLAND_HALF_SIZE - 5;
    v.x = THREE.MathUtils.clamp(moveRes.x, -bound, bound);
    v.z = THREE.MathUtils.clamp(moveRes.z, -bound, bound);
    v.y = moveRes.y;
    v.grounded = moveRes.grounded;

    // Suspension spring-damper for real weight feel on acceleration, braking, & heavy landings
    const accelDelta = (v.speed - prevSpeed) / Math.max(0.008, dt);
    if (!v.grounded) {
      v.airTime += dt;
      const air = stepVehicleAirStunt(spec, {
        pitch: v.pitch,
        roll: v.roll,
        yaw: v.yaw,
        throttle,
        steer,
        flipAccum: v.flipAccum,
        rollAccum: v.rollAccum,
        stuntFlips: v.stuntFlips,
        stuntRolls: v.stuntRolls,
        lastFlipDir: v.lastFlipDir,
        dt,
      });
      v.pitch = air.pitch;
      v.roll = air.roll;
      v.yaw = air.yaw;
      v.flipAccum = air.flipAccum;
      v.rollAccum = air.rollAccum;
      v.stuntFlips = air.stuntFlips;
      v.stuntRolls = air.stuntRolls;
      v.lastFlipDir = air.lastFlipDir;
      if (air.completedStunt) {
        this.showEventBanner(air.completedStunt);
        this.audio.playPickup();
        this.spawnParticles(v.x, v.y + 0.9, v.z, 0xfde047, 12);
      }
    } else {
      // Landing thud + stunt boost reward!
      if (!wasGrounded && v.airTime > 0.25) {
        const impact = Math.min(18, Math.abs(v.vy));
        v.suspensionVel -= impact * (v.kind === 'pickup' ? 0.36 : 0.26);
        this.cameraTrauma = Math.min(0.42, this.cameraTrauma + impact * 0.015);
        this.spawnParticles(v.x, v.y + 0.15, v.z, 0xd6b98c, v.kind === 'pickup' ? 10 : 7);
        if (v.stuntFlips > 0 || v.stuntRolls > 0) {
          const totalStunts = v.stuntFlips + v.stuntRolls;
          v.speed = Math.min(spec.boostSpeed * 1.15, Math.abs(v.speed) + 5.5 + totalStunts * 2.5) * (v.speed >= 0 ? 1 : -1);
          this.showEventBanner(`STUNT LANDED x${totalStunts}! +BOOST`);
          this.spawnParticles(v.x, v.y + 0.5, v.z, 0x38e4ff, 14);
        }
      }
      if (v.vy < 0) v.vy = 0;
      v.airTime = 0;
      v.flipAccum = 0;
      v.rollAccum = 0;
      v.stuntFlips = 0;
      v.stuntRolls = 0;
      v.lastFlipDir = null;

      // Ground terrain slope pitch + heavy weight transfer (squat on boost, nose-dip on brake)
      const sampleDist = v.kind === 'pickup' ? 2.0 : 1.1;
      const hFront = this.terrainHeightAt(v.x + fwdX * sampleDist, v.z + fwdZ * sampleDist);
      const hBack = this.terrainHeightAt(v.x - fwdX * sampleDist, v.z - fwdZ * sampleDist);
      const slopePitch = THREE.MathUtils.clamp(-Math.atan2(hFront - hBack, sampleDist * 2), -0.4, 0.4);
      const squat = THREE.MathUtils.clamp(-accelDelta * (v.kind === 'pickup' ? 0.0065 : 0.0085), -0.14, 0.14);
      const speedRatio = Math.min(1, Math.abs(v.speed) / 14);
      const targetRoll = v.kind === 'motorcycle' ? steer * 0.34 * speedRatio : -steer * 0.085 * speedRatio;
      // Wrap pitch/roll smoothly back to nearest upright orientation after mid-air flips!
      let pDiff = (slopePitch + squat) - v.pitch;
      while (pDiff > Math.PI) pDiff -= Math.PI * 2;
      while (pDiff < -Math.PI) pDiff += Math.PI * 2;
      let rDiff = targetRoll - v.roll;
      while (rDiff > Math.PI) rDiff -= Math.PI * 2;
      while (rDiff < -Math.PI) rDiff += Math.PI * 2;
      v.pitch += pDiff * (1 - Math.exp(-10 * dt));
      v.roll += rDiff * (1 - Math.exp(-11 * dt));
    }

    // Spring-damper vertical suspension bounce
    const kSpring = v.kind === 'pickup' ? 54 : 68;
    const damping = v.kind === 'pickup' ? 8.5 : 10.5;
    v.suspensionVel += (-kSpring * v.suspensionY - damping * v.suspensionVel) * dt;
    v.suspensionY = THREE.MathUtils.clamp(v.suspensionY + v.suspensionVel * dt, -0.32, 0.24);

    v.group.position.set(v.x, v.y + v.suspensionY, v.z);
    v.group.rotation.order = 'YXZ';
    v.group.rotation.set(v.pitch, v.yaw, v.roll);

    // Sync driver position & velocity
    this.px = v.x;
    this.py = v.y;
    this.pz = v.z;
    this.pvx = fwdX * v.speed;
    this.pvy = v.vy;
    this.pvz = fwdZ * v.speed;
    this.pGrounded = v.grounded;

    // Gentle chase camera auto-follow when steering or moving without mouse pointer drag
    const yawDelta = v.yaw - prevYaw;
    if (Math.abs(yawDelta) > 1e-5) {
      this.pYaw += yawDelta;
    } else if (Math.abs(v.speed) > 2.5 && !this.pointerLocked) {
      const targetCamYaw = v.yaw + Math.PI;
      let diff = targetCamYaw - this.pYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pYaw += diff * (1 - Math.exp(-4.5 * dt));
    }

    // Rider rig visibility & pose (rotates cleanly WITH the motorcycle seat during flips & rolls!)
    if (spec.riderVisible) {
      this.playerRig.root.visible = true;
      this.playerRig.heldWeaponGroup.visible = false;
      this.playerRig.shadowDisc.visible = false;
      const seatOffset = _v2.set(0, spec.riderOffsetY - 0.56, -0.08);
      const qBike = new THREE.Quaternion().setFromEuler(new THREE.Euler(v.pitch, v.yaw, v.roll, 'YXZ'));
      seatOffset.applyQuaternion(qBike);
      this.playerRig.root.position.set(
        v.x + seatOffset.x,
        v.y + v.suspensionY + seatOffset.y,
        v.z + seatOffset.z
      );
      this.playerRig.root.rotation.order = 'YXZ';
      this.playerRig.root.rotation.set(v.pitch + 0.14, v.yaw, v.roll * 0.9);
      animateCharacterRig(this.playerRig, 'idle', this.elapsed, 0, true, false, null, dt);
    } else {
      this.playerRig.root.visible = false;
      this.playerRig.heldWeaponGroup.visible = false;
      this.playerRig.shadowDisc.visible = false;
    }

    // Tire dust / water spray particles
    if (v.grounded && Math.abs(v.speed) > 6 && Math.random() < (v.boosting ? 0.85 : 0.42)) {
      const side = (Math.random() - 0.5) * (v.kind === 'pickup' ? 1.4 : 0.25);
      const rx = v.x - fwdX * (v.kind === 'pickup' ? 2.1 : 1.0) + Math.cos(v.yaw) * side;
      const rz = v.z - fwdZ * (v.kind === 'pickup' ? 2.1 : 1.0) - Math.sin(v.yaw) * side;
      this.spawnParticles(rx, v.y + 0.15, rz, inWaterNow ? 0xbae6fd : v.boosting ? 0xfbbf24 : 0xd6b98c, v.boosting ? 3 : 2);
    }

    // Tick down per-target ram cooldowns so each pass hits once cleanly with real knockback
    for (const [key, cd] of this.vehicleRamCooldowns.entries()) {
      if (cd - dt <= 0) this.vehicleRamCooldowns.delete(key);
      else this.vehicleRamCooldowns.set(key, cd - dt);
    }

    // Speed-gated ramming: slow contact = small knockback & 0 damage; fast = damage + strong knockback & lift
    const ram = computeVehicleRamOutcome(v.speed, v.kind);
    if (ram.hit) {
      const moveSign = v.speed >= 0 ? 1 : -1;
      const dirX = fwdX * moveSign;
      const dirZ = fwdZ * moveSign;
      const hitRadius = spec.colliderRadius + 0.95;

      for (const bot of this.bots) {
        if (!bot.alive || this.vehicleRamCooldowns.has(bot.id)) continue;
        if (isActorAtopVehicle(bot.x, bot.y, bot.z, v)) continue;
        const dist = Math.hypot(bot.x - v.x, bot.z - v.z);
        if (dist < hitRadius && Math.abs(bot.y - v.y) < 2.2) {
          this.vehicleRamCooldowns.set(bot.id, ram.isFastRunOver ? 0.58 : 0.42);
          // Push slightly sideways away from bumper center too so bots fly off cleanly instead of snagging underneath
          const rx = bot.x - v.x;
          const rz = bot.z - v.z;
          const rLen = Math.max(0.05, Math.hypot(rx, rz));
          const pushX = dirX * 0.78 + (rx / rLen) * 0.22;
          const pushZ = dirZ * 0.78 + (rz / rLen) * 0.22;
          bot.vx = pushX * ram.knockback;
          bot.vz = pushZ * ram.knockback;
          bot.vy = Math.max(bot.vy, ram.lift);
          bot.grounded = false;
          if (ram.isFastRunOver) {
            this.damageBot(bot, ram.damage, 'player', spec.name, false, bot.x, bot.y + 1.0, bot.z);
            this.spawnParticles(bot.x, bot.y + 0.9, bot.z, 0xfbbf24, 12);
            this.cameraTrauma = Math.min(0.55, this.cameraTrauma + 0.16);
            v.speed *= 0.86;
          } else {
            this.spawnParticles(bot.x, bot.y + 0.65, bot.z, 0xd6b98c, 5);
            v.speed *= 0.92;
          }
        }
      }

      // Also support bumping / running over Player 2 in split-screen mode (unless P2 is riding atop the bed/cab!)
      if (
        this.twoPlayerMode &&
        this.p2Alive &&
        !this.p2OnBus &&
        !this.p2Dropping &&
        this.p2RidingVehicleId !== v.id &&
        !isActorAtopVehicle(this.p2x, this.p2y, this.p2z, v) &&
        !this.vehicleRamCooldowns.has('p2')
      ) {
        const d2 = Math.hypot(this.p2x - v.x, this.p2z - v.z);
        if (d2 < hitRadius && Math.abs(this.p2y - v.y) < 2.2) {
          this.vehicleRamCooldowns.set('p2', ram.isFastRunOver ? 0.65 : 0.45);
          this.p2vx = dirX * ram.knockback;
          this.p2vz = dirZ * ram.knockback;
          this.p2vy = Math.max(this.p2vy, ram.lift);
          this.p2Grounded = false;
          if (ram.isFastRunOver) {
            this.damageP2(ram.damage, 'Player 1', spec.name);
            this.spawnParticles(this.p2x, this.p2y + 0.9, this.p2z, 0xfbbf24, 12);
            v.speed *= 0.86;
          } else {
            this.spawnParticles(this.p2x, this.p2y + 0.65, this.p2z, 0xd6b98c, 5);
            v.speed *= 0.92;
          }
        }
      }
    }
  }

  private updatePlayerGrounded(dt: number): void {
    this.applyArrowCameraLook(dt);
    if (this.activeVehicleId) {
      this.updateVehicleDriving(dt);
      return;
    }
    const gp1 = this.p1GamepadSnap;
    const boogied = this.pBoogieTimer > 0;
    const downed = this.p1Downed;
    if (downed || this.buildMode) this.touchAimToggle = false;
    const sprintPressed =
      this.keys.has(this.keybind('sprint')) ||
      (!this.twoPlayerMode && this.keys.has('ShiftRight')) ||
      (gp1.connected && (gp1.sprintHeld || gp1.boostHeld)) ||
      this.touchInput.sprintHeld;
    const crouchKeyHeld =
      this.keys.has(this.keybind('crouch')) ||
      (!this.twoPlayerMode && this.keys.has('ControlRight')) ||
      (!this.buildMode && this.keys.has('KeyC')) ||
      this.touchInput.crouchHeld;
    const crouchJustPressed =
      (crouchKeyHeld && !this.pPrevCrouchKeyHeld) ||
      (gp1.connected && gp1.crouchJust) ||
      this.touchCrouchQueued;
    this.pPrevCrouchKeyHeld = crouchKeyHeld;

    const isAiming =
      !downed &&
      !boogied &&
      (this.mouseRight || (gp1.connected && gp1.aimHeld) || this.touchInput.aimHeld || this.touchAimToggle) &&
      !this.buildMode &&
      this.screen === 'playing';
    const wadingInWater = isInWater(this.px, this.pz, this.activeMapId) && this.py < WATER_LEVEL + 0.55;

    let mx = (gp1.connected ? gp1.moveRight : 0) + this.touchInput.moveRight;
    let mz = (gp1.connected ? -gp1.moveForward : 0) - this.touchInput.moveForward;
    if (this.keys.has('KeyW')) mz -= 1;
    if (this.keys.has('KeyS')) mz += 1;
    if (this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('KeyD')) mx += 1;
    const hasMoveInput = Math.hypot(mx, mz) > 0.05;

    if (this.pMantleCooldown > 0) this.pMantleCooldown = Math.max(0, this.pMantleCooldown - dt);

    // Handle active Mantle / Ledge Climb vault arc
    if (this.pMantle) {
      this.pMantle.timer += dt;
      const progress = Math.min(1, this.pMantle.timer / this.pMantle.duration);
      const pos = sampleMantleArc(this.pMantle.ledge, progress);
      this.px = THREE.MathUtils.clamp(pos.x, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      this.py = pos.y;
      this.pz = THREE.MathUtils.clamp(pos.z, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      this.pvx = this.pMantle.ledge.faceX * 3.8;
      this.pvy = 0;
      this.pvz = this.pMantle.ledge.faceZ * 3.8;
      this.pGrounded = false;
      this.pFallImmune = true;
      this.pIsTacticalSprinting = false;
      this.pAnimState = 'mantle';

      const targetYaw = Math.atan2(this.pMantle.ledge.faceX, this.pMantle.ledge.faceZ);
      let mDiff = targetYaw - this.playerRig.root.rotation.y;
      while (mDiff > Math.PI) mDiff -= Math.PI * 2;
      while (mDiff < -Math.PI) mDiff += Math.PI * 2;
      this.playerRig.root.rotation.y += mDiff * (1 - Math.exp(-18 * dt));
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.shadowDisc.visible = false;
      this.playerRig.heldWeaponGroup.visible = !boogied && !this.activeEmote;

      if (progress >= 1) {
        this.px = this.pMantle.ledge.targetX;
        this.py = this.pMantle.ledge.targetY;
        this.pz = this.pMantle.ledge.targetZ;
        this.pGrounded = true;
        this.pMantle = null;
        this.pMantleCooldown = 0.12;
        this.pLandTimer = 0.14;
        this.pCamLandDip = Math.max(this.pCamLandDip, 0.14);
        this.spawnParticles(this.px, this.py + 0.1, this.pz, 0xe5e7eb, 7);
        this.audio.playFootstep(this.footstepSurfaceAt(this.px, this.pz, this.py));
      }

      animateCharacterRig(
        this.playerRig,
        'mantle',
        this.elapsed,
        this.pPitch,
        this.slots[this.activeSlot]?.id === 'pickaxe',
        boogied,
        this.activeEmote,
        dt,
        0,
        progress,
        0,
        0,
        resolveWeaponAnimStyle(this.slots[this.activeSlot]),
        0,
        1
      );
      return;
    }

    // Tactical Sprint stamina step (cancels crouch toggle when actively sprinting)
    const wantsTacticalSprint = !downed && !boogied && sprintPressed && !isAiming && !wadingInWater && !this.pSlide.active;
    const stam = stepStamina(
      this.pStamina,
      this.pStaminaRegenDelay,
      this.pSprintExhausted,
      wantsTacticalSprint,
      hasMoveInput && this.pGrounded,
      dt
    );
    this.pStamina = stam.stamina;
    this.pStaminaRegenDelay = stam.regenDelay;
    this.pSprintExhausted = stam.exhausted;
    this.pIsTacticalSprinting = stam.isSprinting && !this.pSlide.active;
    if (this.pIsTacticalSprinting) this.p1CrouchToggled = false;

    const currentHorizSpeed = Math.hypot(this.pvx, this.pvz);

    // Trigger Fortnite-style Slide when pressing crouch while moving fast (or landing while crouching!)
    const canStartSlide =
      !downed &&
      !boogied &&
      !wadingInWater &&
      this.pGrounded &&
      !this.pSlide.active &&
      !this.pRidingRocketId &&
      (crouchJustPressed || (crouchKeyHeld && this.pLandTimer > 0.04)) &&
      currentHorizSpeed >= SLIDE_TRIGGER_SPEED;

    if (canStartSlide) {
      let dirX = this.pvx;
      let dirZ = this.pvz;
      const dLen = Math.hypot(dirX, dirZ) || 1;
      dirX /= dLen;
      dirZ /= dLen;
      const entrySpeed = Math.max(currentHorizSpeed * 1.24, SLIDE_ENTRY_BOOST);
      this.pSlide = {
        active: true,
        dirX,
        dirZ,
        speed: entrySpeed,
        timer: 0,
        slopeGrade: 0,
      };
      this.pSlideJumpActive = false;
      this.p1CrouchToggled = false;
      this.pFovKick = Math.max(this.pFovKick, 7.5);
      this.pCamLandDip = Math.max(this.pCamLandDip, 0.06);
      this.spawnParticles(this.px, this.py + 0.14, this.pz, this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xd6b98c, 6);
      this.audio.playFootstep(this.footstepSurfaceAt(this.px, this.pz, this.py));
    }

    const isCrouching =
      downed ||
      (!boogied &&
        !this.pSlide.active &&
        (crouchKeyHeld || this.p1CrouchToggled));
    const baseSpeed = downed
      ? 2.1
      : boogied
        ? 3.2
        : isCrouching
          ? CROUCH_SPEED
          : isAiming
            ? AIM_SPEED
            : this.pIsTacticalSprinting
              ? TACTICAL_SPRINT_SPEED
              : RUN_SPEED;
    const maxSpeed = wadingInWater ? baseSpeed * 0.62 : baseSpeed;

    // Active Rocket Ride handling
    const mountedRocket = this.pRidingRocketId
      ? this.projectiles.find((pr) => pr.uid === this.pRidingRocketId)
      : undefined;
    if (this.pRidingRocketId && !mountedRocket) {
      this.pRidingRocketId = null;
    }

    if (mountedRocket) {
      this.pSlide.active = false;
      this.px = mountedRocket.x;
      this.py = mountedRocket.y + 0.36;
      this.pz = mountedRocket.z;
      this.pvx = mountedRocket.vx;
      this.pvy = mountedRocket.vy;
      this.pvz = mountedRocket.vz;
      this.pGrounded = true;
      this.pFallImmune = true;

      if (this.justPressed.has(this.keybind('jump')) || (gp1.connected && gp1.jumpJust) || this.touchJumpQueued) {
        this.pRidingRocketId = null;
        this.pvy = Math.max(8.5, mountedRocket.vy + 7.5);
        this.pvx = mountedRocket.vx * 0.72;
        this.pvz = mountedRocket.vz * 0.72;
        this.pGrounded = false;
        this.audio.playJump();
      }
    } else {
      const wasRidingVehId = this.p1RidingVehicleId;
      const mountedVeh = wasRidingVehId ? this.vehicles.find((veh) => veh.id === wasRidingVehId) : undefined;
      let vehSlipVx = 0;
      let vehSlipVz = 0;
      if (wasRidingVehId && !mountedVeh) {
        this.p1RidingVehicleId = null;
      } else if (mountedVeh) {
        const carry = stepVehicleRiderCarry({
          x: this.px,
          y: this.py,
          z: this.pz,
          vx: this.pvx,
          vy: this.pvy,
          vz: this.pvz,
          yaw: this.pYaw,
          prevVehicle: {
            id: mountedVeh.id,
            kind: mountedVeh.kind,
            x: mountedVeh.prevX,
            y: mountedVeh.prevY,
            z: mountedVeh.prevZ,
            yaw: mountedVeh.prevYaw,
            pitch: mountedVeh.prevPitch,
            roll: mountedVeh.prevRoll,
            speed: mountedVeh.prevSpeed,
            suspensionY: mountedVeh.prevSuspensionY,
            grounded: mountedVeh.grounded,
          },
          currVehicle: mountedVeh,
          dt,
        });
        this.px = carry.x;
        this.py = carry.y;
        this.pz = carry.z;
        this.pvx = carry.vx;
        this.pvy = carry.vy;
        this.pvz = carry.vz;
        this.pYaw = carry.yaw;
        vehSlipVx = carry.slipVx;
        vehSlipVz = carry.slipVz;
        if (carry.detached) {
          this.p1RidingVehicleId = null;
          this.pGrounded = false;
        }
      }

      if (wadingInWater && hasMoveInput) {
        this.pSlide.active = false;
        this.waterSplashTimer -= dt;
        if (this.waterSplashTimer <= 0) {
          this.waterSplashTimer = 0.16;
          this.spawnParticles(this.px, WATER_LEVEL + 0.15, this.pz, 0xbef2ff, 4);
        }
      }

      if (this.pIcySlideTimer > 0) {
        this.pIcySlideTimer = Math.max(0, this.pIcySlideTimer - dt);
        if (Math.random() < 0.35) this.spawnParticles(this.px, this.py + 0.12, this.pz, 0xbae6fd, 1);
      }

      // Compute world-space desired direction for steering / running
      let wx = 0;
      let wz = 0;
      if (hasMoveInput) {
        const len = Math.max(1, Math.hypot(mx, mz));
        const nmx = mx / len;
        const nmz = mz / len;
        const sin = Math.sin(this.pYaw);
        const cos = Math.cos(this.pYaw);
        wx = nmx * cos + nmz * sin;
        wz = -nmx * sin + nmz * cos;
      }

      if (this.pSlide.active) {
        if (!this.pGrounded || downed || boogied || isAiming || (sprintPressed && this.pSlide.timer > 0.25 && !crouchKeyHeld)) {
          this.pSlide.active = false;
        } else {
          const eps = 0.6;
          const hPx = this.terrainHeightAt(this.px + eps, this.pz);
          const hNx = this.terrainHeightAt(this.px - eps, this.pz);
          const hPz = this.terrainHeightAt(this.px, this.pz + eps);
          const hNz = this.terrainHeightAt(this.px, this.pz - eps);
          const slopeX = (hPx - hNx) / (eps * 2);
          const slopeZ = (hPz - hNz) / (eps * 2);

          const res = stepSlidePhysics({
            dirX: this.pSlide.dirX,
            dirZ: this.pSlide.dirZ,
            speed: this.pSlide.speed,
            timer: this.pSlide.timer,
            steerX: wx,
            steerZ: wz,
            slopeX,
            slopeZ,
            dt,
          });
          this.pSlide.active = res.active;
          this.pSlide.dirX = res.dirX;
          this.pSlide.dirZ = res.dirZ;
          this.pSlide.speed = res.speed;
          this.pSlide.timer = res.timer;
          this.pSlide.slopeGrade = res.slopeGrade;
          this.pvx = res.vx;
          this.pvz = res.vz;

          this.pDustAccum += dt;
          if (this.pDustAccum >= 0.045) {
            this.pDustAccum = 0;
            const dustColor = this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xd6b98c;
            this.spawnParticles(this.px - res.dirX * 0.3, this.py + 0.1, this.pz - res.dirZ * 0.3, dustColor, 2);
          }
          if (!res.active && crouchKeyHeld) {
            this.p1CrouchToggled = false;
          }
        }
      } else if (this.pSlideJumpActive && !this.pGrounded) {
        // Preserve high explosive slide-jump velocity in mid-air instead of clamping back to sprint speed!
        const air = stepSlideJumpAir(this.pvx, this.pvz, wx, wz, dt);
        this.pvx = air.vx;
        this.pvz = air.vz;
        this.pDustAccum += dt;
        if (this.pDustAccum >= 0.055) {
          this.pDustAccum = 0;
          const trailColor = this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xfef3c7;
          this.spawnParticles(this.px, this.py + 0.2, this.pz, trailColor, 2);
        }
      } else {
        const icyBoost = this.pIcySlideTimer > 0 ? 1.48 : 1.0;
        if (hasMoveInput) {
          const accel = this.pIcySlideTimer > 0 ? 7.5 : this.pGrounded ? (this.pIsTacticalSprinting ? 14.5 : 16.5) : 7.5;
          this.pvx = THREE.MathUtils.lerp(this.pvx, wx * maxSpeed * icyBoost, 1 - Math.exp(-accel * dt));
          this.pvz = THREE.MathUtils.lerp(this.pvz, wz * maxSpeed * icyBoost, 1 - Math.exp(-accel * dt));
          if (this.pIsTacticalSprinting && this.pGrounded) {
            this.pDustAccum += dt;
            if (this.pDustAccum >= 0.095) {
              this.pDustAccum = 0;
              const dustColor = this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xd6c3a5;
              this.spawnParticles(this.px, this.py + 0.08, this.pz, dustColor, 1);
            }
          }
        } else {
          const friction = this.pIcySlideTimer > 0 ? 1.8 : this.pGrounded ? (mountedVeh ? 36 : 14.5) : 3.2;
          this.pvx = THREE.MathUtils.lerp(this.pvx, 0, 1 - Math.exp(-friction * dt));
          this.pvz = THREE.MathUtils.lerp(this.pvz, 0, 1 - Math.exp(-friction * dt));
        }
      }

      if (this.pGrounded) {
        this.coyoteTimer = 0.11;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }
      const jumpJust = (this.justPressed.has(this.keybind('jump')) || (gp1.connected && gp1.jumpJust) || this.touchJumpQueued) && !downed;
      const jumpHeld = (this.keys.has(this.keybind('jump')) || (gp1.connected && gp1.jumpHeld) || this.touchInput.jumpHeld) && !downed;
      if (jumpJust) {
        this.p1CrouchToggled = false;
        this.jumpBufferTimer = 0.12;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      // Check for forgiving Fortnite-style Mantle / Ledge Climb whenever airborne near a ledge!
      if (!downed && !boogied && !mountedVeh && this.pMantleCooldown <= 0 && (!this.pGrounded || jumpJust)) {
        const moveLen = Math.hypot(wx, wz);
        const camFwdX = -Math.sin(this.pYaw);
        const camFwdZ = -Math.cos(this.pYaw);
        const fwdX = moveLen > 0.1 ? wx : camFwdX;
        const fwdZ = moveLen > 0.1 ? wz : camFwdZ;
        const wantsCatch = jumpJust || (jumpHeld && this.pvy > -18.0) || (!this.pGrounded && this.pvy > -18.0 && (moveLen > 0.05 || this.pIsTacticalSprinting));
        if (wantsCatch) {
          let ledge = findMantleLedge({
            x: this.px,
            y: this.py,
            z: this.pz,
            fwdX,
            fwdZ,
            radius: 0.42,
            height: 1.75,
            colliders: this.builtWorld.colliders,
            terrainHeightAt: (tx, tz) => this.terrainHeightAt(tx, tz),
          });
          if (!ledge && moveLen > 0.1) {
            ledge = findMantleLedge({
              x: this.px,
              y: this.py,
              z: this.pz,
              fwdX: camFwdX,
              fwdZ: camFwdZ,
              radius: 0.42,
              height: 1.75,
              colliders: this.builtWorld.colliders,
              terrainHeightAt: (tx, tz) => this.terrainHeightAt(tx, tz),
            });
          }
          if (ledge) {
            this.pMantle = { ledge, timer: 0, duration: MANTLE_DURATION };
            this.pSlide.active = false;
            this.pSlideJumpActive = false;
            this.pGrounded = false;
            this.jumpBufferTimer = 0;
            this.coyoteTimer = 0;
            this.pvy = 0;
            this.pFallImmune = true;
            this.pFovKick = Math.max(this.pFovKick, 4.8);
            this.pCamLandDip = Math.max(this.pCamLandDip, 0.12);
            this.spawnParticles(this.px + ledge.faceX * 0.45, ledge.ledgeY, this.pz + ledge.faceZ * 0.45, 0xe5e7eb, 8);
            this.audio.playJump();
            return;
          }
        }
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        if (this.pSlide.active) {
          // Powerful, fast, long-soaring Slide-Jump!
          const launch = computeSlideJumpLaunch(this.pSlide.dirX, this.pSlide.dirZ, this.pSlide.speed);
          this.pvx = launch.vx;
          this.pvz = launch.vz;
          this.pvy = launch.vy;
          this.pSlide.active = false;
          this.pSlideJumpActive = true;
          this.pFovKick = Math.max(this.pFovKick, 9.5);
          this.spawnParticles(this.px, this.py + 0.14, this.pz, 0xfef3c7, 10);
        } else {
          this.pSlideJumpActive = false;
          this.pvy = 9.25;
        }
        if (mountedVeh) {
          const fwdX = Math.sin(mountedVeh.yaw);
          const fwdZ = Math.cos(mountedVeh.yaw);
          this.pvx += fwdX * mountedVeh.speed * 0.8 + vehSlipVx * 0.5;
          this.pvz += fwdZ * mountedVeh.speed * 0.8 + vehSlipVz * 0.5;
          this.p1RidingVehicleId = null;
        }
        this.pGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.audio.playJump();
      }

      const activeGravity = this.pSlideJumpActive && !this.pGrounded ? SLIDE_JUMP_GRAVITY : 23.0;
      this.pvy -= activeGravity * dt;

      const wasGrounded = this.pGrounded;
      const nextPos = this.moveAndCollideActor(
        this.px,
        this.py,
        this.pz,
        (this.pvx + vehSlipVx) * dt,
        this.pvy * dt,
        (this.pvz + vehSlipVz) * dt,
        0.42,
        this.pSlide.active ? 1.05 : isCrouching ? 1.32 : 1.75,
        wasGrounded,
        null,
        this.p1RidingVehicleId
      );
      this.px = THREE.MathUtils.clamp(nextPos.x, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      this.pz = THREE.MathUtils.clamp(nextPos.z, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      if (nextPos.grounded && !this.pGrounded) {
        this.pSlideJumpActive = false;
        if (this.pvy < -4) {
          this.pLandTimer = 0.18;
          this.pCamLandDip = Math.min(0.24, Math.abs(this.pvy) * 0.015);
          this.audio.playFootstep(this.footstepSurfaceAt(this.px, this.pz, this.py));
          this.spawnParticles(this.px, this.py + 0.08, this.pz, this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xd6b98c, 4);
        }
        this.pFallImmune = false;
      }
      if (mountedVeh && !nextPos.ridingVehicleId && this.p1RidingVehicleId === mountedVeh.id) {
        const fwdX = Math.sin(mountedVeh.yaw);
        const fwdZ = Math.cos(mountedVeh.yaw);
        this.pvx += fwdX * mountedVeh.speed * 0.85 + vehSlipVx;
        this.pvz += fwdZ * mountedVeh.speed * 0.85 + vehSlipVz;
      }
      this.pGrounded = nextPos.grounded;
      this.p1RidingVehicleId = nextPos.ridingVehicleId;
      this.py = nextPos.y;
      if (nextPos.hitFloor) this.pvy = 0;
    }

    const horizSpeed = Math.hypot(this.pvx, this.pvz);
    const p1FireHeld = this.mouseLeft || (gp1.connected && gp1.fireHeld);
    const targetRot =
      isAiming || (!boogied && p1FireHeld) || (!boogied && this.buildMode) || this.pShootTimer > 0
        ? this.pYaw + Math.PI
        : this.pSlide.active
          ? Math.atan2(this.pSlide.dirX, this.pSlide.dirZ)
          : hasMoveInput
            ? Math.atan2(this.pvx, this.pvz)
            : this.playerRig.root.rotation.y;

    let diff = targetRot - this.playerRig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    // Track smooth turn banking so carving left/right feels alive and weighted
    const rawTurn = Math.max(-0.28, Math.min(0.28, diff * (horizSpeed > 1.5 ? 0.45 : 0)));
    this.pTurnLean = THREE.MathUtils.lerp(this.pTurnLean, rawTurn, 1 - Math.exp(-10 * dt));
    this.pPrevMoveYaw = this.playerRig.root.rotation.y;

    const rotRate = this.pSlide.active ? 10 : isAiming || p1FireHeld ? 18 : 11.5;
    this.playerRig.root.rotation.y += diff * (1 - Math.exp(-rotRate * dt));
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.shadowDisc.visible = this.pGrounded;
    this.playerRig.heldWeaponGroup.visible = !boogied && !this.activeEmote;

    if (this.activeEmote && (horizSpeed > 0.85 || !this.pGrounded || this.pSlide.active || this.buildMode || this.isReloading || p1FireHeld || isAiming || isCrouching || boogied)) {
      this.stopEmote();
    }

    if (this.pPendingHammerSlam > 0) {
      this.pPendingHammerSlam -= dt;
      if (this.pPendingHammerSlam <= 0) {
        this.pPendingHammerSlam = 0;
        this.executeShockwaveHammerSlamImpact();
      }
    }
    let pActionProgress = 0;
    if (this.pActionAnim) {
      this.pActionAnim.timer += dt;
      pActionProgress = Math.min(1, this.pActionAnim.timer / this.pActionAnim.duration);
      if (this.pActionAnim.timer >= this.pActionAnim.duration) {
        this.pActionAnim = null;
      }
    }

    if (boogied) {
      this.pAnimState = 'boogie';
    } else if (this.pActionAnim) {
      this.pAnimState = this.pActionAnim.state;
    } else if (this.pSlide.active) {
      this.pAnimState = 'slide';
    } else if (this.pLandTimer > 0) {
      this.pLandTimer = Math.max(0, this.pLandTimer - dt);
      pActionProgress = 1 - this.pLandTimer / 0.18;
      this.pAnimState = 'land';
    } else if (!this.pGrounded) {
      this.pAnimState = this.pvy > 0 ? 'jump' : 'fall';
    } else if (this.pHitFlashTimer > 0) {
      this.pHitFlashTimer -= dt;
      this.pAnimState = 'damage';
    } else if (this.activeEmote) {
      this.pAnimState = 'emote';
    } else if (this.buildMode) {
      this.pAnimState = 'build';
    } else if (this.isReloading) {
      this.pAnimState = 'reload';
    } else if (p1FireHeld && this.slots[this.activeSlot]?.id === 'pickaxe') {
      this.pAnimState = 'harvest';
    } else if (this.pShootTimer > 0 && this.slots[this.activeSlot]?.kind === 'weapon') {
      this.pAnimState = 'shoot';
    } else if (isAiming) {
      this.pAnimState = 'aim';
    } else if (isCrouching) {
      this.pAnimState = 'crouch';
    } else {
      if (this.pIsTacticalSprinting || horizSpeed > 8.1) this.pAnimState = 'sprint';
      else if (horizSpeed > 4.2) this.pAnimState = 'run';
      else if (horizSpeed > 0.55) this.pAnimState = 'walk';
      else this.pAnimState = 'idle';

      if (this.pGrounded && horizSpeed > 1.0) {
        this.footstepAccum += horizSpeed * dt;
        const stepDist = this.pIsTacticalSprinting ? 2.55 : horizSpeed > 4.2 ? 2.3 : 1.9;
        if (this.footstepAccum > stepDist) {
          this.footstepAccum = 0;
          this.audio.playFootstep(this.footstepSurfaceAt(this.px, this.pz, this.py));
        }
      }
    }

    const isPickaxe = this.slots[this.activeSlot]?.id === 'pickaxe';
    const shootPulse = Math.min(1, this.pShootTimer / 0.14);
    const p1RigYaw = this.playerRig.root.rotation.y;
    const p1SinY = Math.sin(p1RigYaw);
    const p1CosY = Math.cos(p1RigYaw);
    const p1InvSpd = horizSpeed > 0.25 ? 1 / horizSpeed : 0;
    const p1LocalZ = p1InvSpd ? (this.pvx * p1SinY + this.pvz * p1CosY) * p1InvSpd : 1;
    const p1LocalX = p1InvSpd ? (this.pvx * p1CosY - this.pvz * p1SinY) * p1InvSpd : 0;
    animateCharacterRig(
      this.playerRig,
      this.pAnimState,
      this.elapsed,
      this.pPitch,
      isPickaxe,
      boogied,
      this.activeEmote,
      dt,
      shootPulse,
      pActionProgress,
      horizSpeed,
      this.pTurnLean,
      resolveWeaponAnimStyle(this.slots[this.activeSlot]),
      p1LocalX,
      p1LocalZ
    );
  }

  private moveAndCollideActor(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    radius: number,
    height: number,
    wasGrounded = false,
    ignoreVehicleId: string | null = null,
    mountedVehicleId: string | null = null
  ): { x: number; y: number; z: number; grounded: boolean; hitFloor: boolean; ridingVehicleId: string | null } {
    let nx = x + dx;
    let nz = z + dz;
    let ny = y + dy;
    let grounded = false;
    let hitFloor = false;

    const footStepUp = 0.55;

    for (const col of this.builtWorld.colliders) {
      if (col.isRamp) continue;
      if (mountedVehicleId && col.maxY <= ny + 1.05) continue;
      if (ny + height <= col.minY + 0.05 || ny >= col.maxY - footStepUp) continue;

      if (nx + radius > col.minX && nx - radius < col.maxX && nz + radius > col.minZ && nz - radius < col.maxZ) {
        const penLeft = nx + radius - col.minX;
        const penRight = col.maxX - (nx - radius);
        const penFront = nz + radius - col.minZ;
        const penBack = col.maxZ - (nz - radius);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);

        if (minPen === penLeft) nx = col.minX - radius;
        else if (minPen === penRight) nx = col.maxX + radius;
        else if (minPen === penFront) nz = col.minZ - radius;
        else nz = col.maxZ + radius;
      }
    }

    let floorY = Math.max(WATER_LEVEL - 0.6, this.terrainHeightAt(nx, nz));

    for (const col of this.builtWorld.colliders) {
      if (nx + radius * 0.7 > col.minX && nx - radius * 0.7 < col.maxX && nz + radius * 0.7 > col.minZ && nz - radius * 0.7 < col.maxZ) {
        if (col.isRamp && col.rampLowY !== undefined && col.rampHighY !== undefined) {
          let t = 0.5;
          if (col.rampDir === 'px') t = (nx - col.minX) / Math.max(0.1, col.maxX - col.minX);
          else if (col.rampDir === 'nx') t = (col.maxX - nx) / Math.max(0.1, col.maxX - col.minX);
          else if (col.rampDir === 'pz') t = (nz - col.minZ) / Math.max(0.1, col.maxZ - col.minZ);
          else if (col.rampDir === 'nz') t = (col.maxZ - nz) / Math.max(0.1, col.maxZ - col.minZ);
          t = THREE.MathUtils.clamp(t, 0, 1);
          const rampSurfaceY = THREE.MathUtils.lerp(col.rampLowY, col.rampHighY, t);
          if (y + 1.2 >= rampSurfaceY && rampSurfaceY > floorY) {
            floorY = rampSurfaceY;
          }
        } else if (y + 0.65 >= col.maxY && col.maxY > floorY) {
          floorY = col.maxY;
        }
      }
    }

    // Oriented 3D vehicle collision + rideable truck bed / motorcycle pillion decks
    let ridingVehicleId: string | null = null;
    for (const veh of this.vehicles) {
      if (veh.id === ignoreVehicleId) continue;
      const vRes = resolveActorAgainstVehicle(
        {
          x: nx,
          y: ny,
          z: nz,
          vy: dy * 25,
          radius,
          height,
          wasGrounded,
          previousFloorY: floorY,
          mountedOnThisVehicle: veh.id === mountedVehicleId,
        },
        veh
      );
      nx = vRes.x;
      nz = vRes.z;
      if (vRes.onVehicle && vRes.floorY >= floorY) {
        floorY = vRes.floorY;
        ridingVehicleId = veh.id;
      }
    }

    // Smooth downhill terrain/ramp/vehicle-bed stickiness so riding over bumps doesn't flicker to 'fall'
    // Keep dy <= 0.004 so upward jumps/vaults cleanly leave the bed at any framerate!
    const stuckOnMountedVeh = mountedVehicleId !== null && ridingVehicleId === mountedVehicleId && dy <= 0.004;
    const stickTol = ridingVehicleId ? 0.52 : 0.34;
    if (stuckOnMountedVeh || ny <= floorY || (wasGrounded && dy <= 0.004 && ny - floorY < stickTol)) {
      ny = floorY;
      grounded = true;
      hitFloor = true;
    } else if (ny > floorY + 0.08) {
      ridingVehicleId = null;
    }

    return { x: nx, y: ny, z: nz, grounded, hitFloor, ridingVehicleId };
  }

  private checkMobileAutoShootReady(def: WeaponDef, ammoInMag: number, isAiming: boolean): boolean {
    const autoShootEnabled = this.settings.mobileAutoShoot !== false;
    if (!this.touchActive || !autoShootEnabled) return false;
    const camOrigin = _v2.copy(this.worldCam.position);
    const camDir = _v3;
    this.worldCam.getWorldDirection(camDir);

    let bestScore = Infinity;
    let bestDist = Infinity;
    let bestAngle = Math.PI;
    let bestTargetX = 0;
    let bestTargetY = 0;
    let bestTargetZ = 0;

    const considerTarget = (tx: number, tyFoot: number, tz: number) => {
      const dx = tx - camOrigin.x;
      const dy = tyFoot + 1.1 - camOrigin.y;
      const dz = tz - camOrigin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.8 || dist > def.range * 0.98) return;
      const inv = 1 / dist;
      const dot = THREE.MathUtils.clamp(camDir.x * dx * inv + camDir.y * dy * inv + camDir.z * dz * inv, -1, 1);
      if (dot < 0.88) return;
      const directHit = this.rayIntersectBox(
        camOrigin,
        camDir,
        tx - 0.64,
        tx + 0.64,
        tyFoot,
        tyFoot + 1.92,
        tz - 0.64,
        tz + 0.64
      );
      const angle = directHit !== null && directHit > 0.4 ? 0 : Math.acos(dot);
      const score = angle * 100 + dist * 0.05;
      if (score < bestScore) {
        bestScore = score;
        bestDist = dist;
        bestAngle = angle;
        bestTargetX = tx;
        bestTargetY = tyFoot + 1.1;
        bestTargetZ = tz;
      }
    };

    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING') continue;
      if (this.activeGameMode === 'team_rumble' && bot.team === 'blue') continue;
      considerTarget(bot.x, bot.y, bot.z);
    }
    const onlineDuos = this.isOnlineDuos();
    const myTeamId = onlineDuos ? netClient.getMyTeamId() : 0;
    for (const peer of this.remotePeers.values()) {
      if (!peer.alive) continue;
      if (onlineDuos && (isFriendlyOnlineTarget('island_duos', myTeamId, peer.teamId) || netClient.isTeammate(peer.id))) {
        continue;
      }
      considerTarget(peer.x, peer.y, peer.z);
    }

    let hasLOS = false;
    if (bestDist < Infinity) {
      hasLOS = true;
      const losDir = _v4.set(
        (bestTargetX - camOrigin.x) / bestDist,
        (bestTargetY - camOrigin.y) / bestDist,
        (bestTargetZ - camOrigin.z) / bestDist
      );
      for (const col of this.builtWorld.colliders) {
        const tHit = this.rayIntersectBox(
          camOrigin,
          losDir,
          col.minX,
          col.maxX,
          col.minY,
          col.maxY,
          col.minZ,
          col.maxZ
        );
        if (tHit !== null && tHit > 0.35 && tHit < bestDist - 0.55) {
          hasLOS = false;
          break;
        }
      }
    }

    return evaluateMobileAutoShoot({
      touchActive: this.touchActive,
      autoShootEnabled,
      screen: this.screen,
      alive: this.pAlive,
      downed: this.p1Downed,
      buildMode: this.buildMode,
      inVehicle: Boolean(this.activeVehicleId),
      boogied: this.pBoogieTimer > 0,
      isReloading: this.isReloading,
      isUsingConsumable: this.isUsingConsumable,
      weaponDef: def,
      ammoInMag,
      targetFound: bestDist < Infinity,
      targetDistance: bestDist,
      hasLineOfSight: hasLOS,
      aimAngleDiffRad: bestAngle,
      isAiming,
    });
  }

  private updatePlayerActions(dt: number): void {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.touchAutoShooting = false;

    if (this.weakPoint.active) {
      this.weakPoint.timer -= dt;
      if (this.weakPoint.timer <= 0) this.weakPoint.active = false;
    }

    if (this.pBoogieTimer > 0 || this.p1Downed || this.activeVehicleId) {
      this.buildPreviewGroup.visible = false;
      this.isReloading = false;
      this.isUsingConsumable = false;
      return;
    }

    // Handle Building Mode Preview & Smooth Fast Turbo Building
    if (this.buildMode) {
      const place = snapToBuildGrid(this.px, this.py, this.pz, this.pYaw, this.selectedBuildPiece, this.terrainHeightFn, this.pPitch);
      this.buildPreviewGroup.visible = true;
      if (!this.buildPreviewInitialized) {
        this.buildPreviewGroup.position.set(place.x, place.y, place.z);
        this.buildPreviewInitialized = true;
      } else {
        const snapLerp = 1 - Math.exp(-36 * dt);
        this.buildPreviewGroup.position.lerp(_v1.set(place.x, place.y, place.z), snapLerp);
      }
      this.buildPreviewGroup.rotation.y = place.rotY;

      (Object.keys(this.buildPreviewMeshes) as BuildPieceType[]).forEach((k) => {
        this.buildPreviewMeshes[k].visible = k === place.piece;
      });

      const occupied = this.placedStructures.some((s) => s.key === place.key);
      let canAfford = this.activeGameMode === 'arena_1v1';
      if (!canAfford) {
        const nextMat = resolveNextAvailableMaterial(this.materials, this.selectedMaterial);
        if (nextMat.switched) {
          this.selectedMaterial = nextMat.material;
          this.autoMatNotice = `AUTO: ${nextMat.material.toUpperCase()}`;
          this.autoMatNoticeTimer = 2.0;
          this.audio.playMenuClick();
        }
        canAfford = nextMat.canAfford;
      }
      const valid = !occupied && canAfford;
      this.buildPreviewMat.color.setHex(valid ? 0x38bdf8 : 0xef4444);

      const p1BuildHeld = this.mouseLeft || (this.p1GamepadSnap.connected && this.p1GamepadSnap.fireHeld) || this.touchInput.fireHeld;
      const p1BuildJust = this.mouseLeftJustPressed || (this.p1GamepadSnap.connected && this.p1GamepadSnap.fireJust) || this.touchFireQueued;
      if ((p1BuildJust || (p1BuildHeld && this.buildCooldown <= 0)) && valid) {
        this.placeStructure(place, this.selectedMaterial, 'player');
        this.buildCooldown = 0.045;
      }
      return;
    }

    this.buildPreviewGroup.visible = false;
    this.buildPreviewInitialized = false;

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const item = this.slots[this.activeSlot];
        if (item) {
          const res = reloadWeaponItem(item, this.ammo);
          this.slots[this.activeSlot] = res.item;
          this.ammo = res.ammo;
        }
      }
      return;
    }

    if (this.isUsingConsumable) {
      this.consumableTimer -= dt;
      if (Math.hypot(this.pvx, this.pvz) > 2.0) {
        this.isUsingConsumable = false;
      } else if (this.consumableTimer <= 0) {
        this.isUsingConsumable = false;
        const item = this.slots[this.activeSlot];
        if (item && item.kind === 'consumable') {
          const res = applyConsumable(this.pHealth, this.pShield, item.id as ConsumableId);
          this.pHealth = res.health;
          this.pShield = res.shield;
          item.count -= 1;
          if (item.count <= 0) {
            this.slots[this.activeSlot] = null;
            this.refreshHeldWeaponMesh();
          }
          this.audio.playPickup();
        }
      }
      return;
    }

    if (this.burstRemaining > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstRemaining -= 1;
        this.burstTimer = 0.085;
        this.fireActiveWeapon(true);
      }
    }

    const active = this.slots[this.activeSlot];
    if (!active) return;

    const p1FireHeld = this.mouseLeft || (this.p1GamepadSnap.connected && this.p1GamepadSnap.fireHeld) || this.touchInput.fireHeld;
    const p1FireJust = this.mouseLeftJustPressed || (this.p1GamepadSnap.connected && this.p1GamepadSnap.fireJust) || this.touchFireQueued;

    if (active.kind === 'consumable') {
      if (p1FireJust && canUseConsumable(this.pHealth, this.pShield, active.id as ConsumableId)) {
        const def = CONSUMABLE_DEFS[active.id as ConsumableId];
        this.isUsingConsumable = true;
        this.consumableTotal = def.useTime;
        this.consumableTimer = def.useTime;
      }
      return;
    }

    const def = WEAPON_DEFS[active.id as WeaponId];
    const p1RightHeld = this.mouseRight || (this.p1GamepadSnap.connected && this.p1GamepadSnap.aimHeld) || this.touchInput.aimHeld || this.touchAimToggle;
    const p1AltJust =
      p1RightHeld && (def.id === 'shockwave_hammer' || def.id === 'infinity_blade') && this.fireCooldown <= 0;
    const mobileAutoTrigger = this.checkMobileAutoShootReady(def, active.ammoInMag, p1RightHeld);
    if (mobileAutoTrigger) {
      this.touchAutoShooting = true;
    }
    const wantsFire = (def.auto ? p1FireHeld : p1FireJust) || mobileAutoTrigger;
    if (p1AltJust && def.id === 'shockwave_hammer') {
      // Shockwave Hammer Right-Click Bounce Flip (INFINITE USES!)
      this.fireCooldown = 0.85;
      this.pActionAnim = { state: 'hammer_bounce', timer: 0, duration: 0.68 };
      this.audio.playGunshot('shockwave_hammer', 1);
      const fwd = _v3;
      this.worldCam.getWorldDirection(fwd);
      const hLen = Math.hypot(fwd.x, fwd.z) || 1;
      this.pvx = (fwd.x / hLen) * 34;
      this.pvy = 22.0;
      this.pvz = (fwd.z / hLen) * 34;
      this.pGrounded = false;
      this.pFallImmune = true;
      this.cameraTrauma = Math.min(0.75, this.cameraTrauma + 0.34);
      this.pFovKick = 11;
      this.spawnShockwaveDome(this.px, this.py, this.pz, 0x9333ea, 7.5, 0.3);
      this.spawnShockwaveRing(this.px, this.py, this.pz, 0x9333ea, 9.2);
      this.spawnShockwaveRing(this.px, this.py + 0.35, this.pz, 0x00e5ff, 6.8);
      this.spawnParticles(this.px, this.py + 0.6, this.pz, 0x00e5ff, 22);
      this.spawnParticles(this.px, this.py + 0.8, this.pz, 0xc084fc, 16);
      return;
    }
    if (p1AltJust && def.id === 'infinity_blade') {
      // Infinity Blade Right-Click Skyward Leap-Cleave (INFINITE USES!)
      this.fireCooldown = 0.72;
      this.pActionAnim = { state: 'hammer_slam', timer: 0, duration: 0.5 };
      this.audio.playGunshot('infinity_blade', 1);
      const fwd = _v3;
      this.worldCam.getWorldDirection(fwd);
      const hLen = Math.hypot(fwd.x, fwd.z) || 1;
      this.pvx = (fwd.x / hLen) * 30;
      this.pvy = 19.5;
      this.pvz = (fwd.z / hLen) * 30;
      this.pGrounded = false;
      this.pFallImmune = true;
      this.pFovKick = 9.5;
      this.spawnShockwaveDome(this.px, this.py, this.pz, 0x7dd3fc, 6.8, 0.28);
      this.spawnShockwaveRing(this.px, this.py + 0.25, this.pz, 0x38bdf8, 8.2);
      this.spawnParticles(this.px, this.py + 0.7, this.pz, 0xe0f2fe, 22);
      return;
    }
    if (this.touchActive && !def.infiniteUses && active.ammoInMag === 0 && !this.isReloading && def.ammoType !== 'none') {
      this.tryStartReload();
      return;
    }
    if (wantsFire && this.fireCooldown <= 0) {
      if (def.id === 'pickaxe') {
        this.fireCooldown = 1 / def.fireRate;
        this.performHarvestSwing();
      } else if (def.id === 'shockwave_hammer') {
        this.fireCooldown = 1 / def.fireRate;
        this.performShockwaveHammerSlam();
      } else if (def.id === 'infinity_blade') {
        this.fireCooldown = 1 / def.fireRate;
        this.performInfinityBladeSlash();
      } else if (def.infiniteUses || active.ammoInMag > 0) {
        this.fireCooldown = 1 / def.fireRate;
        this.fireActiveWeapon(false);
        if (def.burstCount && def.burstCount > 1) {
          this.burstRemaining = def.burstCount - 1;
          this.burstTimer = 0.085;
        }
      } else {
        this.tryStartReload();
      }
    }
  }

  private performShockwaveHammerSlam(): void {
    // Windup leap + dedicated overhead slam animation; impact fires at 0.14s when hammer strikes
    this.pActionAnim = { state: 'hammer_slam', timer: 0, duration: 0.56 };
    this.pPendingHammerSlam = 0.14;
    this.pShootTimer = 0.3;
    this.pvy = Math.max(this.pvy, 6.2);
    this.pGrounded = false;
    this.pFallImmune = true;
    const dir = _v3;
    this.worldCam.getWorldDirection(dir);
    this.pvx += dir.x * 8.0;
    this.pvz += dir.z * 8.0;
    this.spawnParticles(this.px, this.py + 1.8, this.pz, 0xc084fc, 10);
  }

  private executeShockwaveHammerSlamImpact(): void {
    this.audio.playGunshot('shockwave_hammer', 1);
    const dir = _v3;
    this.worldCam.getWorldDirection(dir);
    const slamX = this.px + dir.x * 4.2;
    const slamZ = this.pz + dir.z * 4.2;
    const slamY = Math.max(this.py, this.terrainHeightAt(slamX, slamZ));
    this.cameraTrauma = Math.min(0.9, this.cameraTrauma + 0.52);
    this.pFovKick = 12;
    this.screenHitstop = Math.max(this.screenHitstop, 0.045);
    this.spawnShockwaveDome(slamX, slamY, slamZ, 0x9333ea, 12.2, 0.38);
    this.spawnShockwaveDome(slamX, slamY + 0.2, slamZ, 0x00e5ff, 8.6, 0.28);
    this.spawnShockwaveRing(slamX, slamY, slamZ, 0x9333ea, 14.5);
    this.spawnShockwaveRing(slamX, slamY + 0.4, slamZ, 0x00e5ff, 11.2);
    this.spawnShockwaveRing(slamX, slamY + 0.75, slamZ, 0xfde047, 7.6);
    this.spawnParticles(slamX, slamY + 0.6, slamZ, 0x00e5ff, 34);
    this.spawnParticles(slamX, slamY + 0.9, slamZ, 0x9333ea, 26);

    this.pvy = Math.max(this.pvy, 11.5);
    this.pGrounded = false;
    this.pFallImmune = true;

    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING') continue;
      const imp = computeHammerSlamImpulse(bot.x, bot.y, bot.z, slamX, slamY, slamZ, 13.5);
      if (imp.hit) {
        bot.vx += imp.vx;
        bot.vy = Math.max(bot.vy, imp.vy);
        bot.vz += imp.vz;
        bot.grounded = false;
        this.damageBot(bot, imp.damage, 'player', 'Shockwave Hammer', false, bot.x, bot.y + 1.0, bot.z, 'PLAYER 1');
        this.hitmarkerTimer = 0.24;
        this.audio.playHitmarker(false);
      }
    }
    if (this.twoPlayerMode && this.p2Alive) {
      const imp2 = computeHammerSlamImpulse(this.p2x, this.p2y, this.p2z, slamX, slamY, slamZ, 13.5);
      if (imp2.hit) {
        this.p2vx += imp2.vx;
        this.p2vy = Math.max(this.p2vy, imp2.vy);
        this.p2vz += imp2.vz;
        this.p2Grounded = false;
        this.p2FallImmune = true;
      }
    }
    for (let si = this.placedStructures.length - 1; si >= 0; si--) {
      const st = this.placedStructures[si];
      if (Math.hypot(st.x - slamX, st.z - slamZ) <= 13.5 && Math.abs(st.y - slamY) <= 8.0) {
        this.worldScene.remove(st.mesh);
        for (const cid of st.colliderIds) this.removeColliderById(cid);
        this.placedStructures.splice(si, 1);
        this.spawnParticles(st.x, st.y + 1.2, st.z, 0x00e5ff, 10);
      }
    }
  }

  private executeP2ShockwaveHammerSlamImpact(): void {
    this.audio.playGunshot('shockwave_hammer', 1);
    const dir = _v3;
    this.p2Cam.getWorldDirection(dir);
    const slamX = this.p2x + dir.x * 4.2;
    const slamZ = this.p2z + dir.z * 4.2;
    const slamY = Math.max(this.p2y, this.terrainHeightAt(slamX, slamZ));
    this.spawnShockwaveDome(slamX, slamY, slamZ, 0x9333ea, 12.2, 0.38);
    this.spawnShockwaveDome(slamX, slamY + 0.2, slamZ, 0x00e5ff, 8.6, 0.28);
    this.spawnShockwaveRing(slamX, slamY, slamZ, 0x9333ea, 14.5);
    this.spawnShockwaveRing(slamX, slamY + 0.4, slamZ, 0x00e5ff, 11.2);
    this.spawnShockwaveRing(slamX, slamY + 0.75, slamZ, 0xfde047, 7.6);
    this.spawnParticles(slamX, slamY + 0.6, slamZ, 0x00e5ff, 28);
    this.spawnParticles(slamX, slamY + 0.9, slamZ, 0x9333ea, 22);
    this.p2vy = Math.max(this.p2vy, 11.5);
    this.p2Grounded = false;
    this.p2FallImmune = true;
    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING') continue;
      const imp = computeHammerSlamImpulse(bot.x, bot.y, bot.z, slamX, slamY, slamZ, 13.5);
      if (imp.hit) {
        bot.vx += imp.vx;
        bot.vy = Math.max(bot.vy, imp.vy);
        bot.vz += imp.vz;
        bot.grounded = false;
        this.damageBot(bot, imp.damage, 'player2', 'Shockwave Hammer', false, bot.x, bot.y + 1.0, bot.z, 'PLAYER 2');
      }
    }
  }

  private performInfinityBladeSlash(): void {
    this.audio.playGunshot('infinity_blade', 1);
    this.pActionAnim = { state: 'blade_slash', timer: 0, duration: 0.36 };
    this.pShootTimer = 0.26;
    const dir = _v3;
    this.worldCam.getWorldDirection(dir);
    const hLen = Math.hypot(dir.x, dir.z) || 1;
    this.pvx = (dir.x / hLen) * 28.0;
    this.pvy = Math.max(this.pvy, 9.0);
    this.pvz = (dir.z / hLen) * 28.0;
    this.pGrounded = false;
    this.pFallImmune = true;
    this.pFovKick = 8.5;
    this.cameraTrauma = Math.min(0.68, this.cameraTrauma + 0.24);
    const cx = this.px + dir.x * 3.0;
    const cz = this.pz + dir.z * 3.0;
    this.spawnShockwaveDome(cx, this.py + 0.4, cz, 0x38bdf8, 6.2, 0.24);
    this.spawnShockwaveRing(cx, this.py + 0.9, cz, 0x7dd3fc, 9.2);
    this.spawnShockwaveRing(cx, this.py + 0.4, cz, 0xe0f2fe, 6.8);
    this.spawnParticles(cx, this.py + 1.0, cz, 0xe0f2fe, 28);
    let hitAny = false;
    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING') continue;
      if (Math.hypot(bot.x - cx, bot.z - cz) <= 8.5 && Math.abs(bot.y - this.py) <= 4.2) {
        bot.vx += (dir.x / hLen) * 18;
        bot.vy = Math.max(bot.vy, 9.5);
        bot.vz += (dir.z / hLen) * 18;
        bot.grounded = false;
        this.damageBot(bot, 95, 'player', 'Infinity Blade', false, bot.x, bot.y + 1.1, bot.z, 'PLAYER 1');
        hitAny = true;
      }
    }
    if (hitAny) {
      this.hitmarkerTimer = 0.24;
      this.screenHitstop = Math.max(this.screenHitstop, 0.04);
      this.audio.playHitmarker(false);
    }
    for (let si = this.placedStructures.length - 1; si >= 0; si--) {
      const st = this.placedStructures[si];
      if (Math.hypot(st.x - cx, st.z - cz) <= 8.5 && Math.abs(st.y - this.py) <= 5.5) {
        this.worldScene.remove(st.mesh);
        for (const cid of st.colliderIds) this.removeColliderById(cid);
        this.placedStructures.splice(si, 1);
        this.spawnParticles(st.x, st.y + 1.2, st.z, 0x7dd3fc, 10);
      }
    }
  }

  private tryStartReload(): void {
    if (this.isReloading || this.isUsingConsumable || this.buildMode) return;
    const item = this.slots[this.activeSlot];
    if (!item || item.kind !== 'weapon') return;
    const def = WEAPON_DEFS[item.id as WeaponId];
    if (def.ammoType === 'none' || item.ammoInMag >= def.magSize) return;
    if (this.ammo[def.ammoType] <= 0) return;

    this.isReloading = true;
    this.reloadTotal = def.reloadTime;
    this.reloadTimer = def.reloadTime;
    this.audio.playReload();
  }

  private performHarvestSwing(): void {
    this.audio.playGunshot('pickaxe', 1);
    const dir = _v1;
    this.worldCam.getWorldDirection(dir);
    const origin = _v2.set(this.px, this.py + 1.45, this.pz);

    // Check harvestable objects within swing reach
    let bestHarv: HarvestableObject | null = null;
    let bestDist = WEAPON_DEFS.pickaxe.range;
    for (const h of this.builtWorld.harvestables) {
      if (h.destroyed) continue;
      const toH = _v3.set(h.x - origin.x, h.y + h.height * 0.45 - origin.y, h.z - origin.z);
      const d = toH.length();
      if (d <= bestDist + h.radius) {
        toH.normalize();
        if (toH.dot(dir) > 0.55) {
          bestDist = d;
          bestHarv = h;
        }
      }
    }

    if (bestHarv) {
      // Weak point bonus check
      let hitWeak = false;
      if (this.weakPoint.active && this.weakPoint.targetId === bestHarv.id) {
        const wpDir = _v3.set(this.weakPoint.x - this.worldCam.position.x, this.weakPoint.y - this.worldCam.position.y, this.weakPoint.z - this.worldCam.position.z).normalize();
        if (wpDir.dot(dir) > 0.985) {
          hitWeak = true;
        }
      }

      const dmg = hitWeak ? 100 : 50;
      const yieldAmt = hitWeak ? bestHarv.yieldPerHit * 2 : bestHarv.yieldPerHit;
      bestHarv.hp = Math.max(0, bestHarv.hp - dmg);
      bestHarv.shakeTimer = 0.22;
      this.materials[bestHarv.materialType] += yieldAmt;
      this.materialsGathered += yieldAmt;
      this.targetDurability = { name: bestHarv.name, hp: bestHarv.hp, maxHp: bestHarv.maxHp };
      this.audio.playHarvestHit(hitWeak);
      this.spawnParticles(bestHarv.x, bestHarv.y + 1.2, bestHarv.z, hitWeak ? 0x38bdf8 : 0xd97706, 8);

      if (bestHarv.hp <= 0) {
        bestHarv.destroyed = true;
        bestHarv.mesh.visible = false;
        if (bestHarv.colliderId) this.removeColliderById(bestHarv.colliderId);
        this.weakPoint.active = false;
        this.targetDurability = null;
      } else {
        // Spawn new weak point slightly offset around object facing player
        const ang = Math.atan2(this.px - bestHarv.x, this.pz - bestHarv.z) + (Math.random() - 0.5) * 0.8;
        this.weakPoint = {
          active: true,
          x: bestHarv.x + Math.sin(ang) * (bestHarv.radius * 0.65),
          y: bestHarv.y + Math.min(2.2, bestHarv.height * 0.5) + (Math.random() - 0.3) * 0.5,
          z: bestHarv.z + Math.cos(ang) * (bestHarv.radius * 0.65),
          targetId: bestHarv.id,
          timer: 4.5,
        };
      }
      return;
    }

    // Also allow harvesting drivable vehicles (cars, pickups, motorcycles) for Metal!
    const playerEye = new THREE.Vector3(this.px, this.py + 1.25, this.pz);
    for (let i = 0; i < this.vehicles.length; i++) {
      const veh = this.vehicles[i];
      if (veh.id === this.activeVehicleId) continue;
      const spec = VEHICLE_SPECS[veh.kind];
      const toV = _v3.set(veh.x - playerEye.x, veh.y + 0.9 - playerEye.y, veh.z - playerEye.z);
      const dv = toV.length();
      if (dv <= WEAPON_DEFS.pickaxe.range + spec.colliderRadius + 0.4) {
        toV.normalize();
        if (toV.dot(dir) > 0.62 || dv < spec.colliderRadius + 1.65) {
          const yieldAmt = veh.kind === 'pickup' ? 20 : 14;
          veh.hp -= 40;
          veh.suspensionVel -= 3.2;
          this.materials.metal += yieldAmt;
          this.materialsGathered += yieldAmt;
          this.targetDurability = { name: spec.name, hp: Math.max(0, veh.hp), maxHp: veh.maxHp };
          this.audio.playHarvestHit(false);
          this.spawnParticles(veh.x, veh.y + 0.9, veh.z, 0x94a3b8, 10);
          if (veh.hp <= 0) {
            this.worldScene.remove(veh.group);
            this.vehicles.splice(i, 1);
            this.targetDurability = null;
            this.spawnParticles(veh.x, veh.y + 1.0, veh.z, 0xfbbf24, 18);
          }
          return;
        }
      }
    }

    // Harvest placed player/bot structures and earn back matching materials!
    for (const st of this.placedStructures) {
      if (Math.hypot(st.x - this.px, st.z - this.pz) < 4.5 && Math.abs(st.y - this.py) < 3.6) {
        this.materials[st.material] += 12;
        this.materialsGathered += 12;
        this.damageStructure(st, 50);
        this.audio.playHarvestHit(false);
        this.spawnParticles(st.x, st.y + 1.2, st.z, st.material === 'metal' ? 0x94a3b8 : st.material === 'stone' ? 0x9ca3af : 0xc27d38, 8);
        return;
      }
    }

    // Attack nearby enemies with pickaxe
    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING') continue;
      if (Math.hypot(bot.x - this.px, bot.z - this.pz) < 3.4 && Math.abs(bot.y - this.py) < 2.2) {
        this.damageBot(bot, 20, 'player', 'Harvesting Tool', false, bot.x, bot.y + 1.2, bot.z);
        this.audio.playHitmarker(false);
        return;
      }
    }

    // Universal fallback: allow harvesting ANY building, wall, container, fence, rock, bridge, or prop!
    let hitCol: WorldCollider | null = null;
    let bestT = WEAPON_DEFS.pickaxe.range + 0.8;
    for (const col of this.builtWorld.colliders) {
      if (col.isRamp) continue;
      const t = this.rayIntersectBox(playerEye, dir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
      if (t !== null && t >= 0 && t < bestT) {
        bestT = t;
        hitCol = col;
      }
    }
    if (hitCol) {
      const cx = (hitCol.minX + hitCol.maxX) * 0.5;
      const cz = (hitCol.minZ + hitCol.maxZ) * 0.5;
      const mat = classifyHarvestMaterial(
        this.activeMapId,
        cx,
        cz,
        hitCol.maxX - hitCol.minX,
        hitCol.maxY - hitCol.minY,
        hitCol.maxZ - hitCol.minZ
      );
      const amt = mat === 'wood' ? 14 : mat === 'stone' ? 12 : 10;
      this.materials[mat] += amt;
      this.materialsGathered += amt;
      const hx = playerEye.x + dir.x * bestT;
      const hy = playerEye.y + dir.y * bestT;
      const hz = playerEye.z + dir.z * bestT;
      this.audio.playHarvestHit(false);
      this.spawnParticles(hx, hy, hz, mat === 'metal' ? 0x94a3b8 : mat === 'stone' ? 0x9ca3af : 0xc27d38, 8);
    }
  }

  private fireActiveWeapon(isBurstFollowup: boolean): void {
    const item = this.slots[this.activeSlot];
    if (!item || item.kind !== 'weapon') return;
    const def = WEAPON_DEFS[item.id as WeaponId];
    if (!def.infiniteUses && item.ammoInMag <= 0) return;
    if (!def.infiniteUses) item.ammoInMag -= 1;
    this.shotsFired += 1;
    this.pShootTimer = 0.16;
    if (def.id === 'shockwave_grenade' || def.id === 'boogie_bomb') {
      this.pActionAnim = { state: 'shockwave_throw', timer: 0, duration: 0.34 };
    }

    this.audio.playGunshot(def.id, 1);
    const aimingNow =
      this.mouseRight ||
      (this.p1GamepadSnap.connected && this.p1GamepadSnap.aimHeld) ||
      this.touchInput.aimHeld ||
      this.touchAimToggle;
    const kick = computeWeaponRecoilKick(def.id, aimingNow && !this.buildMode);
    this.pRecoilPitch = Math.max(-0.22, this.pRecoilPitch + kick.pitchKick);
    this.pRecoilYaw = THREE.MathUtils.clamp(this.pRecoilYaw + kick.yawKick, -0.1, 0.1);
    this.cameraTrauma = Math.min(
      0.65,
      this.cameraTrauma + (def.category === 'shotgun' || def.category === 'launcher' || def.id === 'flint_knock' || def.selfKnockback ? 0.28 : 0.09)
    );

    this.playerRig.handSocket.getWorldPosition(_v1);
    if (def.id !== 'boogie_bomb' && def.id !== 'chug_cannon' && def.id !== 'icy_grappler') {
      this.muzzleMesh.position.copy(_v1);
      this.muzzleMesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      this.muzzleMesh.visible = true;
      this.muzzleTimer = 0.055;
    }

    const aimSpread = aimingNow ? def.spread * def.adsSpreadMult : def.spread;
    const camOrigin = _v2.copy(this.worldCam.position);
    const camDir = _v3;
    this.worldCam.getWorldDirection(camDir);

    // Flint-Knock & The Dub self-knockback (crouching cancels impulse)
    if (def.id === 'flint_knock' || def.selfKnockback) {
      const crouching =
        this.keys.has(this.keybind('crouch')) ||
        (!this.twoPlayerMode && this.keys.has('ControlRight')) ||
        this.touchInput.crouchHeld;
      const imp = computeFlintKnockImpulse(camDir.x, camDir.y, camDir.z, crouching);
      if (imp.grantFallImmunity) {
        const mult = def.id === 'the_dub' ? 1.55 : 1.0;
        this.pvx += imp.vx * mult;
        this.pvy = Math.max(this.pvy + imp.vy * (def.id === 'the_dub' ? 1.32 : 1.0), def.id === 'the_dub' ? 14.5 : imp.vy);
        this.pvz += imp.vz * mult;
        this.pGrounded = false;
        this.pFallImmune = true;
        this.pRidingRocketId = null;
        if (def.id === 'the_dub') this.pFovKick = Math.max(this.pFovKick, 6.5);
        this.spawnParticles(_v1.x, _v1.y, _v1.z, def.isExotic ? 0x00e5ff : 0xe5e7eb, def.id === 'the_dub' ? 22 : 14);
      }
    }
    if (def.hopBoost) {
      this.pvy = Math.max(this.pvy, 12.2);
      this.pGrounded = false;
      this.pFallImmune = true;
      this.spawnShockwaveRing(this.px, this.py + 0.15, this.pz, 0x00e5ff, 3.2);
      this.spawnParticles(this.px, this.py + 0.2, this.pz, 0x00e5ff, 14);
    }

    if (def.id === 'grappler' || def.id === 'icy_grappler') {
      let bestT = def.range;
      let hit = false;
      for (const col of this.builtWorld.colliders) {
        const t = this.rayIntersectBox(camOrigin, camDir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
        if (t !== null && t > 0.5 && t < bestT) {
          bestT = t;
          hit = true;
        }
      }
      if (!hit) {
        for (let step = 3; step <= def.range; step += 2) {
          const sx = camOrigin.x + camDir.x * step;
          const sy = camOrigin.y + camDir.y * step;
          const sz = camOrigin.z + camDir.z * step;
          if (sy <= this.terrainHeightAt(sx, sz) + 0.15) {
            bestT = step;
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        const hx = camOrigin.x + camDir.x * bestT;
        const hy = camOrigin.y + camDir.y * bestT;
        const hz = camOrigin.z + camDir.z * bestT;
        this.clearGrapple(false);
        const ropeGeo = new THREE.BufferGeometry().setFromPoints([
          _v1.clone(),
          new THREE.Vector3(hx, hy, hz),
        ]);
        const ropeMat = new THREE.LineBasicMaterial({
          color: def.id === 'icy_grappler' ? 0xbae6fd : 0x38e4ff,
          transparent: true,
          opacity: 0.95,
        });
        const line = new THREE.Line(ropeGeo, ropeMat);
        this.worldScene.add(line);
        this.pGrapple = { targetX: hx, targetY: hy, targetZ: hz, line, elapsed: 0, isIcy: def.id === 'icy_grappler' };
        this.pGrounded = false;
        this.pFallImmune = true;
        this.pRidingRocketId = null;
        this.audio.playGrappleAttach();
        this.spawnParticles(hx, hy, hz, def.id === 'icy_grappler' ? 0xbae6fd : 0x38e4ff, 14);
        this.spawnParticles(hx, hy, hz, def.id === 'icy_grappler' ? 0x00e5ff : 0xef4444, 6);
      } else {
        if (!def.infiniteUses) item.ammoInMag += 1;
        this.fireCooldown = 0.25;
        this.showEventBanner('GRAPPLE OUT OF RANGE!');
      }
    } else if (def.projectileSpeed) {
      const kind: ProjectileEntity['kind'] =
        def.id === 'boogie_bomb'
          ? 'boogie'
          : def.id === 'shockwave_grenade'
            ? 'shockwave'
            : def.id === 'boom_sniper'
              ? 'boom_bolt'
              : def.id === 'chug_cannon'
                ? 'chug_splash'
                : def.id === 'grenade_launcher'
                  ? 'grenade'
                  : 'rocket';
      const rMesh = new THREE.Mesh(
        kind === 'boogie' || kind === 'shockwave' || kind === 'chug_splash'
          ? new THREE.SphereGeometry(kind === 'chug_splash' ? 0.24 : 0.18, 8, 8)
          : kind === 'grenade'
            ? new THREE.SphereGeometry(0.14, 7, 6)
            : new THREE.CylinderGeometry(0.1, 0.1, 0.72, 6),
        new THREE.MeshBasicMaterial({
          color:
            kind === 'boogie'
              ? 0xd946ef
              : kind === 'shockwave'
                ? 0x38e4ff
                : kind === 'chug_splash'
                  ? 0x00e5ff
                  : kind === 'boom_bolt'
                    ? 0xf97316
                    : kind === 'grenade'
                      ? 0x84cc16
                      : 0xf97316,
        })
      );
      if (kind === 'rocket' || kind === 'boom_bolt') {
        rMesh.rotation.x = Math.PI / 2;
      }
      rMesh.position.copy(_v1).addScaledVector(camDir, 0.85);
      rMesh.lookAt(rMesh.position.clone().add(camDir));
      this.worldScene.add(rMesh);
      this.projectiles.push({
        uid: `proj_${++this.projectileSeq}`,
        kind,
        mesh: rMesh,
        x: rMesh.position.x,
        y: rMesh.position.y,
        z: rMesh.position.z,
        vx: camDir.x * def.projectileSpeed,
        vy: camDir.y * def.projectileSpeed + (kind === 'boogie' || kind === 'shockwave' || kind === 'chug_splash' ? 5.6 : kind === 'grenade' ? 4.8 : 0),
        vz: camDir.z * def.projectileSpeed,
        gravity: kind === 'boogie' || kind === 'shockwave' || kind === 'chug_splash' ? 16 : kind === 'grenade' ? 18 : 0,
        weaponName: def.name,
        age: 0,
        ownerId: 'player',
        damage: Math.round(def.damage * RARITY_MULT[item.rarity]),
        splashRadius: def.splashRadius ?? 6.0,
        structureDamage: def.structureDamage,
        launchDirX: camDir.x,
        launchDirZ: camDir.z,
      });
    } else {
      for (let p = 0; p < def.pellets; p++) {
        const dx = camDir.x + (Math.random() - 0.5) * aimSpread;
        const dy = camDir.y + (Math.random() - 0.5) * aimSpread;
        const dz = camDir.z + (Math.random() - 0.5) * aimSpread;
        const rayDir = new THREE.Vector3(dx, dy, dz).normalize();
        this.performHitscanShot('player', def.id, item.rarity, camOrigin, rayDir, def.range, _v1);
      }
    }

    if (!def.infiniteUses && item.ammoInMag === 0) {
      if (def.id === 'boogie_bomb' || def.id === 'shockwave_grenade' || def.id === 'grappler') {
        this.slots[this.activeSlot] = null;
        this.refreshHeldWeaponMesh();
      } else if (!isBurstFollowup) {
        this.tryStartReload();
      }
    }
  }

  private performHitscanShot(
    shooterId: string,
    weaponId: WeaponId,
    rarity: Rarity,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    maxRange: number,
    muzzlePos: THREE.Vector3
  ): void {
    // Alert nearby armed bots to gunfire so fights organically pull in action
    if (this.activeGameMode !== 'arena_1v1' && weaponId !== 'pickaxe') {
      this.notifyBotsOfGunfire(muzzlePos.x, muzzlePos.z, shooterId, 165);
    }

    let bestT = maxRange;
    let hitType: 'none' | 'world' | 'structure' | 'bot' | 'player' | 'p2' | 'extra' | 'remote' = 'none';
    let hitBot: BotActor | null = null;
    let hitExtra: (typeof this.extraPlayers)[number] | null = null;
    let hitRemote: RemotePeer | null = null;
    let hitStruct: PlacedStructure | null = null;
    let hitHeadshot = false;
    let hitResetBtn = false;

    for (const col of this.builtWorld.colliders) {
      const t = this.rayIntersectBox(origin, dir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
      if (t !== null && t > 0.3 && t < bestT) {
        bestT = t;
        hitType = col.isBuildingStructure ? 'structure' : 'world';
        if (col.isBuildingStructure && col.buildId) {
          hitStruct = this.placedStructures.find((s) => s.id === col.buildId) ?? null;
        } else {
          hitStruct = null;
        }
      }
    }

    if (this.activeGameMode === 'arena_1v1' && this.arena && (shooterId === 'player' || shooterId === 'player2' || shooterId === 'player3' || shooterId === 'player4')) {
      const rb = this.arena.resetButtonPos;
      const tReset = this.rayIntersectBox(origin, dir, rb.x - 0.95, rb.x + 0.95, rb.y - 0.45, rb.y + 0.45, rb.z - 0.55, rb.z + 0.55);
      if (tReset !== null && tReset > 0.2 && tReset < bestT) {
        bestT = tReset;
        hitType = 'world';
        hitStruct = null;
        hitResetBtn = true;
      }
    }

    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING' || bot.id === shooterId) continue;
      const t = this.rayIntersectBox(
        origin,
        dir,
        bot.x - 0.56,
        bot.x + 0.56,
        bot.y,
        bot.y + 1.88,
        bot.z - 0.56,
        bot.z + 0.56
      );
      if (t !== null && t > 0.2 && t < bestT) {
        bestT = t;
        hitType = 'bot';
        hitBot = bot;
        hitResetBtn = false;
        const hitY = origin.y + dir.y * t;
        hitHeadshot = hitY >= bot.y + 1.38;
      }
    }

    if (shooterId === 'player') {
      const onlineDuos = this.isOnlineDuos();
      const myTeamId = onlineDuos ? netClient.getMyTeamId() : 0;
      for (const peer of this.remotePeers.values()) {
        if (!peer.alive) continue;
        if (onlineDuos && (isFriendlyOnlineTarget('island_duos', myTeamId, peer.teamId) || netClient.isTeammate(peer.id))) {
          continue;
        }
        const t = this.rayIntersectBox(
          origin,
          dir,
          peer.x - 0.58,
          peer.x + 0.58,
          peer.y,
          peer.y + 1.88,
          peer.z - 0.58,
          peer.z + 0.58
        );
        if (t !== null && t > 0.2 && t < bestT) {
          bestT = t;
          hitType = 'remote';
          hitRemote = peer;
          hitResetBtn = false;
          const hitY = origin.y + dir.y * t;
          hitHeadshot = hitY >= peer.y + 1.38;
        }
      }
    }

    const pvpEnabled = this.activeGameMode === 'arena_1v1' || this.activeGameMode === 'gun_game';
    const isLocalShooter = shooterId === 'player' || shooterId === 'player2' || shooterId === 'player3' || shooterId === 'player4';
    if (shooterId !== 'player' && (pvpEnabled || !isLocalShooter) && this.pAlive) {
      const t = this.rayIntersectBox(
        origin,
        dir,
        this.px - 0.58,
        this.px + 0.58,
        this.py,
        this.py + 1.88,
        this.pz - 0.58,
        this.pz + 0.58
      );
      if (t !== null && t > 0.2 && t < bestT) {
        bestT = t;
        hitType = 'player';
        hitResetBtn = false;
        const hitY = origin.y + dir.y * t;
        hitHeadshot = hitY >= this.py + 1.38;
      }
    }

    if (this.twoPlayerMode && shooterId !== 'player2' && (pvpEnabled || !isLocalShooter) && this.p2Alive) {
      const t = this.rayIntersectBox(
        origin,
        dir,
        this.p2x - 0.58,
        this.p2x + 0.58,
        this.p2y,
        this.p2y + 1.88,
        this.p2z - 0.58,
        this.p2z + 0.58
      );
      if (t !== null && t > 0.2 && t < bestT) {
        bestT = t;
        hitType = 'p2';
        hitResetBtn = false;
        const hitY = origin.y + dir.y * t;
        hitHeadshot = hitY >= this.p2y + 1.38;
      }
    }

    const splitCount = this.getEffectiveSplitCount();
    for (const ep of this.extraPlayers) {
      const epId = `player${ep.slotNum}`;
      if (ep.slotNum <= splitCount && ep.alive && shooterId !== epId && (pvpEnabled || !isLocalShooter)) {
        const t = this.rayIntersectBox(origin, dir, ep.x - 0.58, ep.x + 0.58, ep.y, ep.y + 1.88, ep.z - 0.58, ep.z + 0.58);
        if (t !== null && t > 0.2 && t < bestT) {
          bestT = t;
          hitType = 'extra';
          hitExtra = ep;
          hitResetBtn = false;
          const hitY = origin.y + dir.y * t;
          hitHeadshot = hitY >= ep.y + 1.38;
        }
      }
    }

    const endPt = new THREE.Vector3().copy(origin).addScaledVector(dir, bestT);
    const tracerGeo = new THREE.BufferGeometry().setFromPoints([muzzlePos.clone(), endPt]);
    const tracerColor = hitResetBtn
      ? 0x38e4ff
      : weaponId === 'midas_drum_gun'
        ? 0xfacc15
        : weaponId === 'sky_scar' || weaponId === 'ocean_burst_ar'
          ? 0x38bdf8
          : weaponId === 'shadow_tracker'
            ? 0xa855f7
            : weaponId === 'hop_rock_dualies'
              ? 0x00e5ff
              : weaponId === 'kit_charge_shotgun'
                ? 0xfb923c
                : 0xfef08a;
    const tracerMat = new THREE.LineBasicMaterial({ color: tracerColor, transparent: true, opacity: 0.88 });
    const line = new THREE.Line(tracerGeo, tracerMat);
    this.worldScene.add(line);
    this.tracers.push({ line, age: 0 });
    if (shooterId === 'player' && netClient.getSnapshot().currentRoom) {
      netClient.sendFireEvent({
        originX: muzzlePos.x,
        originY: muzzlePos.y,
        originZ: muzzlePos.z,
        endX: endPt.x,
        endY: endPt.y,
        endZ: endPt.z,
        weaponId,
      });
    }

    const resolveShooterName = () =>
      shooterId === 'player'
        ? 'Player 1'
        : shooterId === 'player2'
          ? 'Player 2'
          : shooterId === 'player3'
            ? 'Player 3'
            : shooterId === 'player4'
              ? 'Player 4'
              : this.bots.find((b) => b.id === shooterId)?.name ?? 'Opponent';

    const markShooterHit = () => {
      if (shooterId === 'player2') {
        this.p2HitmarkerTimer = 0.16;
        this.p2HitmarkerHeadshot = hitHeadshot;
        this.audio.playHitmarker(hitHeadshot);
      } else if (shooterId === 'player3' || shooterId === 'player4') {
        const sep = this.extraPlayers.find((p) => `player${p.slotNum}` === shooterId);
        if (sep) {
          sep.hitmarkerTimer = 0.16;
          sep.hitmarkerHeadshot = hitHeadshot;
        }
        this.audio.playHitmarker(hitHeadshot);
      }
    };

    if (hitResetBtn) {
      this.spawnParticles(endPt.x, endPt.y, endPt.z, 0x38e4ff, 12);
      this.resetArenaBuilds();
    } else if (hitType === 'bot' && hitBot) {
      const dmg = computeWeaponDamage(weaponId, rarity, bestT, hitHeadshot);
      const shooterName = resolveShooterName();
      const botHadShield = hitBot.shield > 0;
      this.damageBot(hitBot, dmg, shooterId, WEAPON_DEFS[weaponId].name, hitHeadshot, endPt.x, endPt.y, endPt.z, shooterName);
      if (WEAPON_DEFS[weaponId].revealOnHit) {
        this.spawnParticles(hitBot.x, hitBot.y + 1.4, hitBot.z, 0x00e5ff, 12);
        this.spawnShockwaveRing(hitBot.x, hitBot.y + 0.2, hitBot.z, 0x00e5ff, 2.8);
      }
      const botShieldBreak = botHadShield && hitBot.shield === 0;
      if (shooterId === 'player') {
        this.shotsHit += 1;
        if (hitHeadshot) this.headshots += 1;
        const wasElim = !hitBot.alive;
        this.hitmarkerTimer = wasElim ? 0.28 : 0.16;
        this.hitmarkerHeadshot = hitHeadshot;
        this.hitmarkerShieldBreak = botShieldBreak;
        this.hitmarkerElim = wasElim;
        this.audio.playHitmarker(hitHeadshot);
      } else {
        markShooterHit();
      }
      this.spawnParticles(endPt.x, endPt.y, endPt.z, hitBot.shield > 0 || botShieldBreak ? 0x38bdf8 : 0xef4444, 6);
    } else if (hitType === 'player') {
      const dmg = computeWeaponDamage(weaponId, rarity, bestT, hitHeadshot);
      const shooterBot = this.bots.find((b) => b.id === shooterId);
      const shooterName = resolveShooterName();
      const shooterPos = shooterId === 'player2' ? { x: this.p2x, z: this.p2z } : shooterBot ? { x: shooterBot.x, z: shooterBot.z } : undefined;
      const wasShielded = this.pShield > 0;
      this.damagePlayer(dmg, shooterName, WEAPON_DEFS[weaponId].name, hitHeadshot, shooterPos);
      markShooterHit();
      this.spawnParticles(endPt.x, endPt.y, endPt.z, wasShielded ? 0x38bdf8 : 0xef4444, 5);
    } else if (hitType === 'p2') {
      const dmg = computeWeaponDamage(weaponId, rarity, bestT, hitHeadshot);
      const shooterName = resolveShooterName();
      const wasShielded = this.p2Shield > 0;
      this.damageP2(dmg, shooterName, WEAPON_DEFS[weaponId].name);
      const shieldBreak = wasShielded && this.p2Shield === 0;
      if (shooterId === 'player') {
        this.shotsHit += 1;
        this.damageDealt += dmg;
        if (hitHeadshot) this.headshots += 1;
        this.hitmarkerTimer = 0.16;
        this.hitmarkerHeadshot = hitHeadshot;
        this.hitmarkerShieldBreak = shieldBreak;
        this.audio.playHitmarker(hitHeadshot);
        this.spawnDamageNumber(endPt.x, endPt.y + 0.35, endPt.z, dmg, wasShielded, hitHeadshot, shieldBreak);
      } else {
        markShooterHit();
      }
      this.spawnParticles(endPt.x, endPt.y, endPt.z, wasShielded ? 0x38bdf8 : 0xef4444, 5);
    } else if (hitType === 'extra' && hitExtra) {
      const dmg = computeWeaponDamage(weaponId, rarity, bestT, hitHeadshot);
      const shooterName = resolveShooterName();
      const wasShielded = hitExtra.shield > 0;
      this.damageExtraPlayer(hitExtra, dmg, shooterName, WEAPON_DEFS[weaponId].name);
      const shieldBreak = wasShielded && hitExtra.shield === 0;
      if (shooterId === 'player') {
        this.shotsHit += 1;
        this.damageDealt += dmg;
        if (hitHeadshot) this.headshots += 1;
        this.hitmarkerTimer = 0.16;
        this.hitmarkerHeadshot = hitHeadshot;
        this.hitmarkerShieldBreak = shieldBreak;
        this.audio.playHitmarker(hitHeadshot);
        this.spawnDamageNumber(endPt.x, endPt.y + 0.35, endPt.z, dmg, wasShielded, hitHeadshot, shieldBreak);
      } else {
        markShooterHit();
      }
      this.spawnParticles(endPt.x, endPt.y, endPt.z, wasShielded ? 0x38bdf8 : 0xef4444, 5);
    } else if (hitType === 'remote' && hitRemote) {
      const dmg = computeWeaponDamage(weaponId, rarity, bestT, hitHeadshot);
      const wasShielded = hitRemote.shield > 0;
      const shieldBreak = wasShielded && hitRemote.shield <= dmg;
      netClient.sendHit(hitRemote.id, dmg, WEAPON_DEFS[weaponId].name, hitHeadshot);
      this.shotsHit += 1;
      this.damageDealt += dmg;
      if (hitHeadshot) this.headshots += 1;
      this.hitmarkerTimer = 0.16;
      this.hitmarkerHeadshot = hitHeadshot;
      this.hitmarkerShieldBreak = shieldBreak;
      this.audio.playHitmarker(hitHeadshot);
      this.spawnDamageNumber(endPt.x, endPt.y + 0.35, endPt.z, dmg, wasShielded, hitHeadshot, shieldBreak);
      this.spawnParticles(endPt.x, endPt.y, endPt.z, wasShielded ? 0x38bdf8 : 0xef4444, 6);
    } else if (hitType === 'structure' && hitStruct) {
      this.damageStructure(hitStruct, WEAPON_DEFS[weaponId].structureDamage);
      this.spawnParticles(endPt.x, endPt.y, endPt.z, 0xd97706, 4);
    } else if (hitType === 'world') {
      this.spawnParticles(endPt.x, endPt.y, endPt.z, 0xd1d5db, 3);
    }
  }

  private rayIntersectBox(
    o: THREE.Vector3,
    d: THREE.Vector3,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number
  ): number | null {
    const invX = d.x !== 0 ? 1 / d.x : 1e9;
    const invY = d.y !== 0 ? 1 / d.y : 1e9;
    const invZ = d.z !== 0 ? 1 / d.z : 1e9;

    const t1 = (minX - o.x) * invX;
    const t2 = (maxX - o.x) * invX;
    const t3 = (minY - o.y) * invY;
    const t4 = (maxY - o.y) * invY;
    const t5 = (minZ - o.z) * invZ;
    const t6 = (maxZ - o.z) * invZ;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
    if (tmax < 0 || tmin > tmax) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  private damageBot(
    bot: BotActor,
    amount: number,
    attackerId: string,
    weaponName: string,
    isHeadshot: boolean,
    hx: number,
    hy: number,
    hz: number,
    attackerName = 'Player 1'
  ): void {
    if (!bot.alive) return;
    const hadShield = bot.shield > 0;
    const res = applyDamageToVitals(bot.health, bot.shield, amount);
    bot.health = res.health;
    bot.shield = res.shield;
    bot.hitFlashTimer = 0.12;
    const shieldBreak = hadShield && res.shield === 0;
    if (amount > 0 && bot.boogieTimer > 0) {
      bot.boogieTimer = 0;
    }

    const isLocalShooter =
      attackerId === 'player' || attackerId === 'player2' || attackerId === 'player3' || attackerId === 'player4';
    if (isLocalShooter) {
      this.damageDealt += res.shieldHit + res.healthHit;
      this.spawnDamageNumber(hx, hy + 0.4, hz, amount, hadShield && res.shieldHit > 0, isHeadshot, shieldBreak);
      bot.targetBotId = attackerId;
      bot.state = 'ENGAGING';
    } else if (!bot.targetBotId) {
      bot.targetBotId = attackerId;
      bot.state = 'ENGAGING';
    }

    if (res.eliminated) {
      bot.alive = false;
      bot.state = 'ELIMINATED';
      bot.koTimer = 1.4;
      if (attackerId === 'player') {
        this.eliminations += 1;
        const siphoned = applyEliminationSiphon(this.pHealth, this.pShield, 25);
        this.pHealth = siphoned.health;
        this.pShield = siphoned.shield;
        this.screenHitstop = 0.045;
        this.killBannerText = `ELIMINATED ${bot.name} (+25 SIPHON)`;
        this.killBannerTimer = 2.6;
        this.audio.playElimination();
        if (netClient.getSnapshot().currentRoom) {
          netClient.sendKillEvent(
            netClient.getSnapshot().profile?.displayName ?? 'Player 1',
            bot.name,
            weaponName
          );
        }
      } else if (attackerId === 'player2') {
        this.p2Eliminations += 1;
        const siphoned = applyEliminationSiphon(this.p2Health, this.p2Shield, 25);
        this.p2Health = siphoned.health;
        this.p2Shield = siphoned.shield;
        this.killBannerText = `P2 ELIMINATED ${bot.name} (+25 SIPHON)`;
        this.killBannerTimer = 2.6;
        this.audio.playElimination();
      } else if (attackerId === 'player3' || attackerId === 'player4') {
        const ep = this.extraPlayers.find((p) => `player${p.slotNum}` === attackerId);
        if (ep) {
          ep.eliminations += 1;
          const siphoned = applyEliminationSiphon(ep.health, ep.shield, 25);
          ep.health = siphoned.health;
          ep.shield = siphoned.shield;
          this.killBannerText = `P${ep.slotNum} ELIMINATED ${bot.name} (+25 SIPHON)`;
          this.killBannerTimer = 2.6;
        }
        this.audio.playElimination();
      }
      this.pushKillFeed(attackerName, bot.name, weaponName, isLocalShooter);
      if (bot.isBoss) {
        const spot = BOSS_VAULT_SPOTS[this.activeMapId];
        this.spawnVaultKeycard(bot.x, Math.max(WATER_LEVEL + 0.1, groundHeightAt(bot.x, bot.z, this.activeMapId)), bot.z);
        const mythicDrops: WeaponId[] = [spot.bossWeapon, spot.bonusMythic];
        if (spot.extraMythic) mythicDrops.push(spot.extraMythic);
        mythicDrops.forEach((mw, mi) => {
          this.spawnPickup(bot.x + 1.4 + mi * 1.6, bot.y + 0.25, bot.z + (mi % 2 === 0 ? 0.6 : -0.6), 'weapon', {
            uid: `boss_mythic_${mw}_${Date.now()}_${mi}`,
            kind: 'weapon',
            id: mw,
            rarity: 'mythic',
            ammoInMag: WEAPON_DEFS[mw].magSize,
            count: 1,
          });
        });
        this.showEventBanner(`${bot.name} DEFEATED! MYTHICS & KEYCARD DROPPED!`);
      }
      if (this.activeGameMode === 'team_rumble') {
        if (isLocalShooter || this.bots.find((b) => b.id === attackerId)?.team === 'blue') {
          this.teamBlueScore += 1;
        } else if (bot.team === 'blue') {
          this.teamRedScore += 1;
        }
        bot.respawnTimer = 3.0;
      } else if (this.activeGameMode === 'gun_game') {
        bot.respawnTimer = 2.6;
        if (attackerId === 'player') {
          this.gunGameLevel += 1;
          if (this.gunGameLevel < GUN_GAME_LADDER.length) {
            this.equipGunGameWeapon(this.gunGameLevel);
            this.showEventBanner(`TIER ${this.gunGameLevel + 1}/${GUN_GAME_LADDER.length} — ${WEAPON_DEFS[GUN_GAME_LADDER[this.gunGameLevel]].name.toUpperCase()}!`);
          }
        } else {
          const killerBot = this.bots.find((b) => b.id === attackerId);
          if (killerBot) killerBot.gunGameLevel = (killerBot.gunGameLevel ?? 0) + 1;
        }
      }
      if (this.activeGameMode === 'arena_1v1') {
        this.arenaRespawnBot = 1.6;
        this.showEventBanner('ROUND WON — RESPAWNING BOT!');
      } else if (this.activeGameMode === 'island' || this.activeGameMode === 'zone_wars') {
        if (bot.weaponId !== 'pickaxe') {
          this.spawnPickup(bot.x, bot.y, bot.z, 'weapon', {
            uid: `drop_${++this.pickupSeq}`,
            kind: 'weapon',
            id: bot.weaponId,
            rarity: bot.rarity,
            ammoInMag: WEAPON_DEFS[bot.weaponId].magSize,
            count: 1,
          });
        }
        this.spawnPickup(bot.x + 0.8, bot.y, bot.z + 0.5, 'material', undefined, {
          materialType: 'wood',
          materialAmount: 30,
        });
      }
      this.spawnEliminationDrone(bot.x, bot.y, bot.z, bot.rig, false);
    }
  }

  private damagePlayer(
    amount: number,
    attackerName: string,
    weaponName: string,
    _isHeadshot: boolean,
    attackerPos?: { x: number; z: number }
  ): void {
    if (!this.pAlive || amount <= 0) return;
    if (this.activeGameMode === 'sandbox') return;
    if (attackerPos) {
      this.pushDamageDirection(attackerPos.x, attackerPos.z);
    }
    const isDuosIsland = (this.twoPlayerMode || this.isOnlineDuos()) && this.activeGameMode !== 'arena_1v1';
    const onlinePartner = this.isOnlineDuos() ? this.getOnlineDuoPartner() : null;
    if (this.p1Downed) {
      this.pHealth = Math.max(0, this.pHealth - amount);
      this.damageFlashTimer = 0.25;
      this.audio.playPlayerHurt();
      if (this.pHealth <= 0) {
        this.p1Downed = false;
        this.pAlive = false;
        this.p1RebootCard = { x: this.px, y: this.py, z: this.pz, active: true };
        this.pushKillFeed(attackerName, netClient.getSnapshot().profile?.displayName ?? 'Player 1', weaponName, true);
        this.spawnEliminationDrone(this.px, this.py, this.pz, this.playerRig, true);
        const anyPartnerAlive = this.twoPlayerMode ? this.p2Alive : Boolean(onlinePartner && onlinePartner.alive);
        if (!anyPartnerAlive) {
          const aliveBots = this.bots.filter((b) => b.alive).length;
          this.finishMatch(false, aliveBots + 1);
        } else {
          this.showEventBanner('ELIMINATED — REBOOT AT ANY VAN!');
        }
      }
      return;
    }

    const res = applyDamageToVitals(this.pHealth, this.pShield, amount);
    this.pHealth = res.health;
    this.pShield = res.shield;
    this.damageFlashTimer = 0.28;
    this.pHitFlashTimer = 0.14;
    if (this.pBoogieTimer > 0) this.pBoogieTimer = 0;
    this.cameraTrauma = Math.min(0.6, this.cameraTrauma + 0.22);
    this.audio.playPlayerHurt();

    if (res.eliminated) {
      const partnerUp = this.twoPlayerMode
        ? this.p2Alive && !this.p2Downed
        : Boolean(onlinePartner && onlinePartner.alive && !onlinePartner.downed);
      if (isDuosIsland && partnerUp) {
        this.p1Downed = true;
        this.pHealth = 100;
        this.pShield = 0;
        this.p1BleedOut = DUO_BLEEDOUT_SECONDS;
        this.p1ReviveProgress = 0;
        this.buildMode = false;
        this.buildPreviewGroup.visible = false;
        this.isReloading = false;
        this.isUsingConsumable = false;
        this.activeVehicleId = null;
        this.clearGrapple(false);
        this.playerRig.root.visible = true;
        this.audio.playDownedAlert();
        this.showEventBanner(
          onlinePartner
            ? `DOWNED! ${onlinePartner.name.toUpperCase()} CAN REVIVE YOU`
            : 'P1 DOWNED! P2 HOLD [.] / X TO REVIVE'
        );
        return;
      }
      this.pAlive = false;
      this.p1Downed = false;
      this.pRidingRocketId = null;
      this.activeVehicleId = null;
      this.clearGrapple(false);
      this.eliminatedBy = attackerName === 'The Storm' ? 'The Storm' : `${attackerName} (${weaponName})`;
      this.pushKillFeed(attackerName, 'Player 1', weaponName, true);
      if (netClient.getSnapshot().currentRoom) {
        netClient.sendKillEvent(
          attackerName,
          netClient.getSnapshot().profile?.displayName ?? 'Player 1',
          weaponName
        );
      }
      const aliveBots = this.bots.filter((b) => b.alive).length;
      this.spawnEliminationDrone(this.px, this.py, this.pz, this.playerRig, true);
      if (this.activeGameMode === 'arena_1v1') {
        if (attackerName === 'Player 2') this.p2Eliminations += 1;
        this.arenaRespawnP1 = 1.6;
        this.showEventBanner('ELIMINATED — RESPAWNING...');
      } else if (this.activeGameMode === 'team_rumble' || this.activeGameMode === 'gun_game') {
        if (this.activeGameMode === 'team_rumble') this.teamRedScore += 1;
        this.pRespawnTimer = 2.4;
        this.showEventBanner('ELIMINATED — REDEPLOYING...');
      } else if (this.twoPlayerMode && this.p2Alive) {
        this.p1RebootCard = { x: this.px, y: this.py, z: this.pz, active: true };
        this.showEventBanner('P1 ELIMINATED — REBOOT AT ANY VAN!');
      } else if (!this.twoPlayerMode && aliveBots > 0 && (this.activeGameMode === 'island' || this.activeGameMode === 'zone_wars')) {
        this.recordProgressionOnce(false, aliveBots + 1);
        this.victory = false;
        this.placement = Math.max(2, aliveBots + 1);
        this.spectatingActive = true;
        this.spectateIndex = 0;
        this.pointerLocked = false;
        document.exitPointerLock?.();
        this.showEventBanner('ELIMINATED — SPECTATING MATCH');
      } else {
        this.finishMatch(false, aliveBots + 1);
      }
    }
  }

  private damageP2(amount: number, attackerName: string, weaponName: string): void {
    if (!this.p2Alive || amount <= 0) return;
    const isDuosIsland = this.twoPlayerMode && this.activeGameMode !== 'arena_1v1';
    if (this.p2Downed) {
      this.p2Health = Math.max(0, this.p2Health - amount);
      this.p2DamageFlashTimer = 0.25;
      this.audio.playPlayerHurt();
      if (this.p2Health <= 0) {
        this.p2Downed = false;
        this.p2Alive = false;
        this.pushKillFeed(attackerName, 'Player 2', weaponName, true);
        this.spawnEliminationDrone(this.p2x, this.p2y, this.p2z, this.p2Rig, true);
        if (!this.pAlive) {
          const aliveBots = this.bots.filter((b) => b.alive).length;
          this.finishMatch(false, aliveBots + 1);
        } else {
          this.showEventBanner('PLAYER 2 ELIMINATED!');
        }
      }
      return;
    }

    const res = applyDamageToVitals(this.p2Health, this.p2Shield, amount);
    this.p2Health = res.health;
    this.p2Shield = res.shield;
    this.p2DamageFlashTimer = 0.28;
    this.p2HitFlashTimer = 0.14;
    if (this.p2BoogieTimer > 0) this.p2BoogieTimer = 0;
    if (this.p2ActiveEmote) this.stopP2Emote();
    this.audio.playPlayerHurt();

    if (res.eliminated) {
      if (isDuosIsland && this.pAlive && !this.p1Downed) {
        this.p2Downed = true;
        this.p2Health = 100;
        this.p2Shield = 0;
        this.p2BleedOut = DUO_BLEEDOUT_SECONDS;
        this.p2ReviveProgress = 0;
        this.p2BuildMode = false;
        this.p2BuildPreviewGroup.visible = false;
        this.p2IsReloading = false;
        this.p2IsUsingConsumable = false;
        this.p2ActiveVehicleId = null;
        this.clearGrapple(true);
        this.p2Rig.root.visible = true;
        this.audio.playDownedAlert();
        this.showEventBanner(`P2 DOWNED! P1 HOLD [${formatKeyCodeLabel(this.keybind('interact'))}] TO REVIVE`);
        return;
      }
      this.p2Alive = false;
      this.p2Downed = false;
      this.p2RidingRocketId = null;
      this.p2ActiveVehicleId = null;
      this.clearGrapple(true);
      this.pushKillFeed(attackerName, 'Player 2', weaponName, true);
      const aliveBots = this.bots.filter((b) => b.alive).length;
      this.spawnEliminationDrone(this.p2x, this.p2y, this.p2z, this.p2Rig, true);
      if (this.activeGameMode === 'arena_1v1') {
        if (attackerName === 'Player 1') this.eliminations += 1;
        this.arenaRespawnP2 = 1.6;
        this.showEventBanner('P2 ELIMINATED — RESPAWNING...');
      } else {
        this.eliminatedBy = attackerName === 'The Storm' ? 'The Storm' : `${attackerName} (${weaponName})`;
        this.finishMatch(false, aliveBots + 1);
      }
    }
  }

  private updateP2VehicleDriving(dt: number): void {
    const v = this.vehicles.find((veh) => veh.id === this.p2ActiveVehicleId);
    if (!v) {
      this.p2ActiveVehicleId = null;
      return;
    }

    const gp = this.p2GamepadSnap;
    const spec = VEHICLE_SPECS[v.kind];
    const keyThrottle = (this.isArrowUpPressed() ? 1 : 0) - (this.isArrowDownPressed() ? 1 : 0);
    const gpThrottle = gp.connected ? (gp.fireHeld ? 1 : 0) - (gp.aimHeld ? 1 : 0) + gp.moveForward * 0.85 : 0;
    const throttle = THREE.MathUtils.clamp(keyThrottle !== 0 ? keyThrottle : gpThrottle, -1, 1);

    const keySteer = (this.isArrowRightPressed() ? 1 : 0) - (this.isArrowLeftPressed() ? 1 : 0);
    const steer = THREE.MathUtils.clamp(keySteer !== 0 ? keySteer : gp.connected ? gp.moveRight : 0, -1, 1);
    const boost = (this.keys.has('ShiftRight') || this.keys.has('Semicolon') || (gp.connected && gp.boostHeld)) && throttle > 0.1;
    const inWaterNow = isInWater(v.x, v.z, this.activeMapId);

    const prevYaw = v.yaw;
    const prevSpeed = v.speed;
    const wasGrounded = v.grounded;

    if (wasGrounded) {
      const next = stepVehicleDrive(spec, {
        speed: v.speed,
        yaw: v.yaw,
        throttle,
        steer,
        boost,
        inWater: inWaterNow,
        dt,
      });
      v.speed = next.speed;
      v.yaw = next.yaw;
      v.boosting = boost && v.speed > 4 && !inWaterNow;
    } else {
      v.speed *= Math.exp(-0.22 * dt);
      v.boosting = false;
    }

    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const dx = fwdX * v.speed * dt;
    const dz = fwdZ * v.speed * dt;

    if (wasGrounded && (this.justPressed.has('ShiftRight') || (gp.connected && gp.jumpJust))) {
      v.vy = spec.jumpVelocity;
      v.grounded = false;
      v.suspensionVel += 2.2;
    }

    v.vy -= spec.gravity * dt;
    const moveRes = this.moveAndCollideActor(
      v.x,
      v.y,
      v.z,
      dx,
      v.vy * dt,
      dz,
      spec.colliderRadius,
      v.kind === 'pickup' ? 1.8 : 1.5,
      wasGrounded,
      v.id
    );

    if (wasGrounded && !moveRes.grounded && Math.abs(v.speed) > 9.5 && v.vy < 4.5) {
      const pop = Math.min(12.5, Math.abs(v.speed) * (v.kind === 'motorcycle' ? 0.52 : 0.34));
      v.vy = Math.max(v.vy, pop);
    }

    const actualHoriz = Math.hypot(moveRes.x - v.x, moveRes.z - v.z);
    const desiredHoriz = Math.hypot(dx, dz);
    if (desiredHoriz > 0.02 && actualHoriz < desiredHoriz * 0.42) {
      v.speed *= 0.38;
    }

    const bound = ISLAND_HALF_SIZE - 5;
    v.x = THREE.MathUtils.clamp(moveRes.x, -bound, bound);
    v.z = THREE.MathUtils.clamp(moveRes.z, -bound, bound);
    v.y = moveRes.y;
    v.grounded = moveRes.grounded;

    const accelDelta = (v.speed - prevSpeed) / Math.max(0.008, dt);
    if (!v.grounded) {
      v.airTime += dt;
      const air = stepVehicleAirStunt(spec, {
        pitch: v.pitch,
        roll: v.roll,
        yaw: v.yaw,
        throttle,
        steer,
        flipAccum: v.flipAccum,
        rollAccum: v.rollAccum,
        stuntFlips: v.stuntFlips,
        stuntRolls: v.stuntRolls,
        lastFlipDir: v.lastFlipDir,
        dt,
      });
      v.pitch = air.pitch;
      v.roll = air.roll;
      v.yaw = air.yaw;
      v.flipAccum = air.flipAccum;
      v.rollAccum = air.rollAccum;
      v.stuntFlips = air.stuntFlips;
      v.stuntRolls = air.stuntRolls;
      v.lastFlipDir = air.lastFlipDir;
      if (air.completedStunt) {
        this.showEventBanner(`P2 ${air.completedStunt}`);
        this.audio.playPickup();
        this.spawnParticles(v.x, v.y + 0.9, v.z, 0xfde047, 12);
      }
    } else {
      if (!wasGrounded && v.airTime > 0.25) {
        const impact = Math.min(18, Math.abs(v.vy));
        v.suspensionVel -= impact * (v.kind === 'pickup' ? 0.36 : 0.26);
        this.spawnParticles(v.x, v.y + 0.15, v.z, 0xd6b98c, 8);
      }
      if (v.vy < 0) v.vy = 0;
      v.airTime = 0;
      v.flipAccum = 0;
      v.rollAccum = 0;
      v.stuntFlips = 0;
      v.stuntRolls = 0;
      v.lastFlipDir = null;

      const sampleDist = v.kind === 'pickup' ? 2.0 : 1.1;
      const hFront = this.terrainHeightAt(v.x + fwdX * sampleDist, v.z + fwdZ * sampleDist);
      const hBack = this.terrainHeightAt(v.x - fwdX * sampleDist, v.z - fwdZ * sampleDist);
      const slopePitch = THREE.MathUtils.clamp(-Math.atan2(hFront - hBack, sampleDist * 2), -0.4, 0.4);
      const squat = THREE.MathUtils.clamp(-accelDelta * (v.kind === 'pickup' ? 0.0065 : 0.0085), -0.14, 0.14);
      const speedRatio = Math.min(1, Math.abs(v.speed) / 14);
      const targetRoll = v.kind === 'motorcycle' ? steer * 0.34 * speedRatio : -steer * 0.085 * speedRatio;
      let pDiff = slopePitch + squat - v.pitch;
      while (pDiff > Math.PI) pDiff -= Math.PI * 2;
      while (pDiff < -Math.PI) pDiff += Math.PI * 2;
      let rDiff = targetRoll - v.roll;
      while (rDiff > Math.PI) rDiff -= Math.PI * 2;
      while (rDiff < -Math.PI) rDiff += Math.PI * 2;
      v.pitch += pDiff * (1 - Math.exp(-10 * dt));
      v.roll += rDiff * (1 - Math.exp(-11 * dt));
    }

    const kSpring = v.kind === 'pickup' ? 54 : 68;
    const damping = v.kind === 'pickup' ? 8.5 : 10.5;
    v.suspensionVel += (-kSpring * v.suspensionY - damping * v.suspensionVel) * dt;
    v.suspensionY = THREE.MathUtils.clamp(v.suspensionY + v.suspensionVel * dt, -0.32, 0.24);

    v.group.position.set(v.x, v.y + v.suspensionY, v.z);
    v.group.rotation.order = 'YXZ';
    v.group.rotation.set(v.pitch, v.yaw, v.roll);

    this.p2x = v.x;
    this.p2y = v.y;
    this.p2z = v.z;
    this.p2vx = fwdX * v.speed;
    this.p2vy = v.vy;
    this.p2vz = fwdZ * v.speed;
    this.p2Grounded = v.grounded;

    const yawDelta = v.yaw - prevYaw;
    if (Math.abs(yawDelta) > 1e-5) {
      this.p2Yaw += yawDelta;
    } else if (Math.abs(v.speed) > 2.5) {
      const targetCamYaw = v.yaw + Math.PI;
      let diff = targetCamYaw - this.p2Yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.p2Yaw += diff * (1 - Math.exp(-4.5 * dt));
    }

    if (spec.riderVisible) {
      this.p2Rig.root.visible = true;
      this.p2Rig.heldWeaponGroup.visible = false;
      this.p2Rig.shadowDisc.visible = false;
      const seatOffset = _v2.set(0, spec.riderOffsetY - 0.56, -0.08);
      const qBike = new THREE.Quaternion().setFromEuler(new THREE.Euler(v.pitch, v.yaw, v.roll, 'YXZ'));
      seatOffset.applyQuaternion(qBike);
      this.p2Rig.root.position.set(
        v.x + seatOffset.x,
        v.y + v.suspensionY + seatOffset.y,
        v.z + seatOffset.z
      );
      this.p2Rig.root.rotation.order = 'YXZ';
      this.p2Rig.root.rotation.set(v.pitch + 0.14, v.yaw, v.roll * 0.9);
      animateCharacterRig(this.p2Rig, 'idle', this.elapsed + 0.5, 0, true, false, null, dt);
    } else {
      this.p2Rig.root.visible = false;
      this.p2Rig.heldWeaponGroup.visible = false;
      this.p2Rig.shadowDisc.visible = false;
    }

    // Ram bots with P2's vehicle (Duos co-op never hurts P1 when riding or friendly!)
    const ram = computeVehicleRamOutcome(v.speed, v.kind);
    if (ram.hit) {
      const moveSign = v.speed >= 0 ? 1 : -1;
      const dirX = fwdX * moveSign;
      const dirZ = fwdZ * moveSign;
      const hitRadius = spec.colliderRadius + 0.95;
      for (const bot of this.bots) {
        if (!bot.alive || this.vehicleRamCooldowns.has(`p2_${bot.id}`)) continue;
        if (isActorAtopVehicle(bot.x, bot.y, bot.z, v)) continue;
        if (Math.hypot(bot.x - v.x, bot.z - v.z) < hitRadius && Math.abs(bot.y - v.y) < 2.2) {
          this.vehicleRamCooldowns.set(`p2_${bot.id}`, ram.isFastRunOver ? 0.58 : 0.42);
          bot.vx = dirX * ram.knockback;
          bot.vz = dirZ * ram.knockback;
          bot.vy = Math.max(bot.vy, ram.lift);
          bot.grounded = false;
          if (ram.isFastRunOver) {
            this.damageBot(bot, ram.damage, 'player2', spec.name, false, bot.x, bot.y + 1.0, bot.z);
            this.spawnParticles(bot.x, bot.y + 0.9, bot.z, 0xfbbf24, 12);
            v.speed *= 0.86;
          } else {
            this.spawnParticles(bot.x, bot.y + 0.65, bot.z, 0xd6b98c, 5);
            v.speed *= 0.92;
          }
        }
      }
    }
  }

  private updatePlayer2(dt: number, allowCombat: boolean): void {
    // Player 2 Camera Look via ArrowLeft/ArrowRight, IJKL, or Gamepad right stick
    this.applyP2CameraLook(dt);
    if (this.p2ActiveVehicleId) {
      this.updateP2VehicleDriving(dt);
      return;
    }
    const gp = this.p2GamepadSnap;
    const p2Turning =
      this.isArrowLeftPressed() ||
      this.isArrowRightPressed() ||
      this.isKeyJPressed() ||
      this.isKeyLPressed() ||
      (gp.connected && Math.abs(gp.lookRight) > 0.12);

    if (this.p2Dropping) {
      this.p2SkydiveElapsed += dt;
      const gY = Math.max(WATER_LEVEL, groundHeightAt(this.p2x, this.p2z, this.activeMapId));
      const alt = Math.max(0, this.p2y - gY);
      if (alt <= GLIDER_AUTO_DEPLOY_ALTITUDE && !this.p2IsGliding && this.p2vy < -6) {
        this.p2IsGliding = true;
      }
      const fastDive = !this.p2IsGliding && (this.isArrowUpPressed() || (gp.connected && gp.moveForward > 0.4));
      this.p2Rig.glider.visible = this.p2IsGliding;
      const moveSpeed = this.p2IsGliding ? 23.0 : fastDive ? 22.0 : 18.0;
      const fallSpeed = this.p2IsGliding ? -7.2 : fastDive ? -18.8 : -14.0;

      let mx = gp.connected ? gp.moveRight : 0;
      let mz = gp.connected ? -gp.moveForward : 0;
      if (this.isArrowUpPressed()) mz -= 1;
      if (this.isArrowDownPressed()) mz += 1;
      if (Math.hypot(mx, mz) > 0.05) {
        const len = Math.max(1, Math.hypot(mx, mz));
        mx /= len;
        mz /= len;
        const sin = Math.sin(this.p2Yaw);
        const cos = Math.cos(this.p2Yaw);
        this.p2x += (mx * cos + mz * sin) * moveSpeed * dt;
        this.p2z += (-mx * sin + mz * cos) * moveSpeed * dt;
      }
      if (this.p2vy > 0) {
        this.p2vy -= 22.0 * dt;
      } else {
        this.p2vy = THREE.MathUtils.lerp(this.p2vy, fallSpeed, 1 - Math.exp(-4.5 * dt));
      }
      this.p2y += this.p2vy * dt;

      const landY = Math.max(WATER_LEVEL + 0.1, groundHeightAt(this.p2x, this.p2z, this.activeMapId));
      if (this.p2y <= landY) {
        this.p2y = landY;
        this.p2vy = 0;
        this.p2Grounded = true;
        this.p2FallImmune = false;
        this.p2Dropping = false;
        this.p2IsGliding = false;
        this.p2SkydiveElapsed = 0;
        this.p2Rig.glider.visible = false;
        this.p2Rig.heldWeaponGroup.visible = true;
        this.p2LandTimer = 0.22;
        this.audio.playFootstep(this.footstepSurfaceAt(this.p2x, this.p2z, this.p2y));
      }
      this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
      this.p2Rig.root.rotation.y = this.p2Yaw + Math.PI;
      this.p2Rig.shadowDisc.visible = false;
      this.p2Rig.heldWeaponGroup.visible = false;
      animateCharacterRig(this.p2Rig, this.p2IsGliding ? 'fall' : 'skydive', this.elapsed + 0.5, 0, false, false, null, dt);
      return;
    }

    const boogied = this.p2BoogieTimer > 0;
    const downed = this.p2Downed;
    const p2SprintPressed =
      this.keys.has('Semicolon') || (gp.connected && (gp.sprintHeld || gp.boostHeld));
    const p2CrouchKeyHeld = this.keys.has('ControlRight');
    const p2CrouchJust =
      (p2CrouchKeyHeld && !this.p2PrevCrouchKeyHeld) || (gp.connected && gp.crouchJust);
    this.p2PrevCrouchKeyHeld = p2CrouchKeyHeld;
    const wadingInWater = isInWater(this.p2x, this.p2z, this.activeMapId) && this.p2y < WATER_LEVEL + 0.55;

    // P2 moves via Up/Down arrows OR Gamepad left stick
    let mx = gp.connected ? gp.moveRight : 0;
    let mz = gp.connected ? -gp.moveForward : 0;
    if (this.isArrowUpPressed()) mz -= 1;
    if (this.isArrowDownPressed()) mz += 1;
    const hasMove2 = Math.hypot(mx, mz) > 0.05;

    if (this.p2MantleCooldown > 0) this.p2MantleCooldown = Math.max(0, this.p2MantleCooldown - dt);

    if (this.p2Mantle) {
      this.p2Mantle.timer += dt;
      const progress = Math.min(1, this.p2Mantle.timer / this.p2Mantle.duration);
      const pos = sampleMantleArc(this.p2Mantle.ledge, progress);
      this.p2x = THREE.MathUtils.clamp(pos.x, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      this.p2y = pos.y;
      this.p2z = THREE.MathUtils.clamp(pos.z, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      this.p2vx = this.p2Mantle.ledge.faceX * 3.8;
      this.p2vy = 0;
      this.p2vz = this.p2Mantle.ledge.faceZ * 3.8;
      this.p2Grounded = false;
      this.p2FallImmune = true;
      this.p2IsTacticalSprinting = false;
      this.p2AnimState = 'mantle';
      const targetYaw = Math.atan2(this.p2Mantle.ledge.faceX, this.p2Mantle.ledge.faceZ);
      let mDiff = targetYaw - this.p2Rig.root.rotation.y;
      while (mDiff > Math.PI) mDiff -= Math.PI * 2;
      while (mDiff < -Math.PI) mDiff += Math.PI * 2;
      this.p2Rig.root.rotation.y += mDiff * (1 - Math.exp(-18 * dt));
      this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
      this.p2Rig.shadowDisc.visible = false;
      this.p2Rig.heldWeaponGroup.visible = !boogied && !this.p2ActiveEmote;
      if (progress >= 1) {
        this.p2x = this.p2Mantle.ledge.targetX;
        this.p2y = this.p2Mantle.ledge.targetY;
        this.p2z = this.p2Mantle.ledge.targetZ;
        this.p2Grounded = true;
        this.p2Mantle = null;
        this.p2MantleCooldown = 0.12;
        this.p2LandTimer = 0.14;
        this.p2CamLandDip = Math.max(this.p2CamLandDip, 0.14);
        this.spawnParticles(this.p2x, this.p2y + 0.1, this.p2z, 0xe5e7eb, 7);
        this.audio.playFootstep(this.footstepSurfaceAt(this.p2x, this.p2z, this.p2y));
      }
      animateCharacterRig(
        this.p2Rig,
        'mantle',
        this.elapsed + 0.5,
        this.p2Pitch,
        this.p2Slots[this.p2ActiveSlot]?.id === 'pickaxe',
        boogied,
        this.p2ActiveEmote,
        dt,
        0,
        progress,
        0,
        0,
        resolveWeaponAnimStyle(this.p2Slots[this.p2ActiveSlot]),
        0,
        1
      );
      return;
    }

    const stam2 = stepStamina(
      this.p2Stamina,
      this.p2StaminaRegenDelay,
      this.p2SprintExhausted,
      !downed && !boogied && p2SprintPressed && !wadingInWater && !this.p2Slide.active,
      hasMove2 && this.p2Grounded,
      dt
    );
    this.p2Stamina = stam2.stamina;
    this.p2StaminaRegenDelay = stam2.regenDelay;
    this.p2SprintExhausted = stam2.exhausted;
    this.p2IsTacticalSprinting = stam2.isSprinting && !this.p2Slide.active;
    if (this.p2IsTacticalSprinting) this.p2CrouchToggled = false;

    const p2CurSpeed = Math.hypot(this.p2vx, this.p2vz);
    if (
      !downed &&
      !boogied &&
      !wadingInWater &&
      this.p2Grounded &&
      !this.p2Slide.active &&
      !this.p2RidingRocketId &&
      (p2CrouchJust || (p2CrouchKeyHeld && this.p2LandTimer > 0.04)) &&
      p2CurSpeed >= SLIDE_TRIGGER_SPEED
    ) {
      const dLen = Math.hypot(this.p2vx, this.p2vz) || 1;
      this.p2Slide = {
        active: true,
        dirX: this.p2vx / dLen,
        dirZ: this.p2vz / dLen,
        speed: Math.max(p2CurSpeed * 1.24, SLIDE_ENTRY_BOOST),
        timer: 0,
        slopeGrade: 0,
      };
      this.p2SlideJumpActive = false;
      this.p2CrouchToggled = false;
      this.p2CamLandDip = Math.max(this.p2CamLandDip, 0.06);
      this.spawnParticles(this.p2x, this.p2y + 0.14, this.p2z, this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xd6b98c, 5);
    }

    const isCrouching = downed || (!boogied && !this.p2Slide.active && (p2CrouchKeyHeld || this.p2CrouchToggled));
    const baseSpeed = downed ? 2.1 : boogied ? 3.2 : isCrouching ? CROUCH_SPEED : this.p2IsTacticalSprinting ? TACTICAL_SPRINT_SPEED : RUN_SPEED;
    const maxSpeed = wadingInWater ? baseSpeed * 0.62 : baseSpeed;

    const mountedRocket = this.p2RidingRocketId
      ? this.projectiles.find((pr) => pr.uid === this.p2RidingRocketId)
      : undefined;
    if (this.p2RidingRocketId && !mountedRocket) {
      this.p2RidingRocketId = null;
    }

    if (mountedRocket) {
      this.p2Slide.active = false;
      this.p2x = mountedRocket.x;
      this.p2y = mountedRocket.y + 0.36;
      this.p2z = mountedRocket.z;
      this.p2vx = mountedRocket.vx;
      this.p2vy = mountedRocket.vy;
      this.p2vz = mountedRocket.vz;
      this.p2Grounded = true;
      this.p2FallImmune = true;

      if (this.justPressed.has('ShiftRight')) {
        this.p2RidingRocketId = null;
        this.p2vy = Math.max(8.5, mountedRocket.vy + 7.5);
        this.p2vx = mountedRocket.vx * 0.72;
        this.p2vz = mountedRocket.vz * 0.72;
        this.p2Grounded = false;
        this.audio.playJump();
      }
    } else {
      // Carry Player 2 on moving/turning vehicles with centrifugal/acceleration balance slip
      const wasRidingVehId = this.p2RidingVehicleId;
      const mountedVeh = wasRidingVehId ? this.vehicles.find((veh) => veh.id === wasRidingVehId) : undefined;
      let vehSlipVx = 0;
      let vehSlipVz = 0;
      if (wasRidingVehId && !mountedVeh) {
        this.p2RidingVehicleId = null;
      } else if (mountedVeh) {
        const carry = stepVehicleRiderCarry({
          x: this.p2x,
          y: this.p2y,
          z: this.p2z,
          vx: this.p2vx,
          vy: this.p2vy,
          vz: this.p2vz,
          yaw: this.p2Yaw,
          prevVehicle: {
            id: mountedVeh.id,
            kind: mountedVeh.kind,
            x: mountedVeh.prevX,
            y: mountedVeh.prevY,
            z: mountedVeh.prevZ,
            yaw: mountedVeh.prevYaw,
            pitch: mountedVeh.prevPitch,
            roll: mountedVeh.prevRoll,
            speed: mountedVeh.prevSpeed,
            suspensionY: mountedVeh.prevSuspensionY,
            grounded: mountedVeh.grounded,
          },
          currVehicle: mountedVeh,
          dt,
        });
        this.p2x = carry.x;
        this.p2y = carry.y;
        this.p2z = carry.z;
        this.p2vx = carry.vx;
        this.p2vy = carry.vy;
        this.p2vz = carry.vz;
        this.p2Yaw = carry.yaw;
        vehSlipVx = carry.slipVx;
        vehSlipVz = carry.slipVz;
        if (carry.detached) {
          this.p2RidingVehicleId = null;
          this.p2Grounded = false;
        }
      }

      let wx = 0;
      let wz = 0;
      if (hasMove2) {
        const len = Math.max(1, Math.hypot(mx, mz));
        const nmx = mx / len;
        const nmz = mz / len;
        const sin = Math.sin(this.p2Yaw);
        const cos = Math.cos(this.p2Yaw);
        wx = nmx * cos + nmz * sin;
        wz = -nmx * sin + nmz * cos;
      }

      if (this.p2Slide.active) {
        if (!this.p2Grounded || downed || boogied) {
          this.p2Slide.active = false;
        } else {
          const eps = 0.6;
          const slopeX = (this.terrainHeightAt(this.p2x + eps, this.p2z) - this.terrainHeightAt(this.p2x - eps, this.p2z)) / (eps * 2);
          const slopeZ = (this.terrainHeightAt(this.p2x, this.p2z + eps) - this.terrainHeightAt(this.p2x, this.p2z - eps)) / (eps * 2);
          const res = stepSlidePhysics({
            dirX: this.p2Slide.dirX,
            dirZ: this.p2Slide.dirZ,
            speed: this.p2Slide.speed,
            timer: this.p2Slide.timer,
            steerX: wx,
            steerZ: wz,
            slopeX,
            slopeZ,
            dt,
          });
          this.p2Slide.active = res.active;
          this.p2Slide.dirX = res.dirX;
          this.p2Slide.dirZ = res.dirZ;
          this.p2Slide.speed = res.speed;
          this.p2Slide.timer = res.timer;
          this.p2Slide.slopeGrade = res.slopeGrade;
          this.p2vx = res.vx;
          this.p2vz = res.vz;
          this.p2DustAccum += dt;
          if (this.p2DustAccum >= 0.05) {
            this.p2DustAccum = 0;
            this.spawnParticles(this.p2x - res.dirX * 0.3, this.p2y + 0.1, this.p2z - res.dirZ * 0.3, this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xd6b98c, 2);
          }
        }
      } else if (this.p2SlideJumpActive && !this.p2Grounded) {
        const air2 = stepSlideJumpAir(this.p2vx, this.p2vz, wx, wz, dt);
        this.p2vx = air2.vx;
        this.p2vz = air2.vz;
        this.p2DustAccum += dt;
        if (this.p2DustAccum >= 0.055) {
          this.p2DustAccum = 0;
          this.spawnParticles(this.p2x, this.p2y + 0.2, this.p2z, this.activeMapId === 'frostbite' ? 0xe0f2fe : 0xfef3c7, 2);
        }
      } else if (hasMove2) {
        const accel = this.p2Grounded ? (this.p2IsTacticalSprinting ? 14.5 : 16.5) : 7.5;
        this.p2vx = THREE.MathUtils.lerp(this.p2vx, wx * maxSpeed, 1 - Math.exp(-accel * dt));
        this.p2vz = THREE.MathUtils.lerp(this.p2vz, wz * maxSpeed, 1 - Math.exp(-accel * dt));
      } else {
        const friction = this.p2Grounded ? (mountedVeh ? 36 : 14.5) : 3.2;
        this.p2vx = THREE.MathUtils.lerp(this.p2vx, 0, 1 - Math.exp(-friction * dt));
        this.p2vz = THREE.MathUtils.lerp(this.p2vz, 0, 1 - Math.exp(-friction * dt));
      }

      if (this.p2Grounded) this.p2Coyote = 0.11;
      else this.p2Coyote = Math.max(0, this.p2Coyote - dt);
      const p2JumpJust = (this.justPressed.has('ShiftRight') || (gp.connected && gp.jumpJust)) && !downed;
      const p2JumpHeld = (this.keys.has('ShiftRight') || (gp.connected && gp.jumpHeld)) && !downed;
      if (p2JumpJust) {
        this.p2JumpBuffer = 0.12;
      } else {
        this.p2JumpBuffer = Math.max(0, this.p2JumpBuffer - dt);
      }

      if (!downed && !boogied && !mountedVeh && this.p2MantleCooldown <= 0 && (!this.p2Grounded || p2JumpJust)) {
        const moveLen = Math.hypot(wx, wz);
        const camFwdX = -Math.sin(this.p2Yaw);
        const camFwdZ = -Math.cos(this.p2Yaw);
        const fwdX = moveLen > 0.1 ? wx : camFwdX;
        const fwdZ = moveLen > 0.1 ? wz : camFwdZ;
        if (p2JumpJust || (p2JumpHeld && this.p2vy > -18.0) || (!this.p2Grounded && this.p2vy > -18.0 && (moveLen > 0.05 || this.p2IsTacticalSprinting))) {
          let ledge = findMantleLedge({
            x: this.p2x,
            y: this.p2y,
            z: this.p2z,
            fwdX,
            fwdZ,
            radius: 0.42,
            height: 1.75,
            colliders: this.builtWorld.colliders,
            terrainHeightAt: (tx, tz) => this.terrainHeightAt(tx, tz),
          });
          if (!ledge && moveLen > 0.1) {
            ledge = findMantleLedge({
              x: this.p2x,
              y: this.p2y,
              z: this.p2z,
              fwdX: camFwdX,
              fwdZ: camFwdZ,
              radius: 0.42,
              height: 1.75,
              colliders: this.builtWorld.colliders,
              terrainHeightAt: (tx, tz) => this.terrainHeightAt(tx, tz),
            });
          }
          if (ledge) {
            this.p2Mantle = { ledge, timer: 0, duration: MANTLE_DURATION };
            this.p2Slide.active = false;
            this.p2SlideJumpActive = false;
            this.p2Grounded = false;
            this.p2JumpBuffer = 0;
            this.p2Coyote = 0;
            this.p2vy = 0;
            this.p2FallImmune = true;
            this.p2CamLandDip = Math.max(this.p2CamLandDip, 0.12);
            this.spawnParticles(this.p2x + ledge.faceX * 0.45, ledge.ledgeY, this.p2z + ledge.faceZ * 0.45, 0xe5e7eb, 8);
            this.audio.playJump();
            return;
          }
        }
      }

      if (this.p2JumpBuffer > 0 && this.p2Coyote > 0) {
        if (this.p2Slide.active) {
          const launch2 = computeSlideJumpLaunch(this.p2Slide.dirX, this.p2Slide.dirZ, this.p2Slide.speed);
          this.p2vx = launch2.vx;
          this.p2vz = launch2.vz;
          this.p2vy = launch2.vy;
          this.p2Slide.active = false;
          this.p2SlideJumpActive = true;
          this.spawnParticles(this.p2x, this.p2y + 0.14, this.p2z, 0xfef3c7, 8);
        } else {
          this.p2SlideJumpActive = false;
          this.p2vy = 9.25;
        }
        if (mountedVeh) {
          const fwdX = Math.sin(mountedVeh.yaw);
          const fwdZ = Math.cos(mountedVeh.yaw);
          this.p2vx += fwdX * mountedVeh.speed * 0.8 + vehSlipVx * 0.5;
          this.p2vz += fwdZ * mountedVeh.speed * 0.8 + vehSlipVz * 0.5;
          this.p2RidingVehicleId = null;
        }
        this.p2Grounded = false;
        this.p2Coyote = 0;
        this.p2JumpBuffer = 0;
        this.audio.playJump();
      }

      this.p2vy -= (this.p2SlideJumpActive && !this.p2Grounded ? SLIDE_JUMP_GRAVITY : 23.0) * dt;
      const wasGrounded = this.p2Grounded;
      const nextPos = this.moveAndCollideActor(
        this.p2x,
        this.p2y,
        this.p2z,
        (this.p2vx + vehSlipVx) * dt,
        this.p2vy * dt,
        (this.p2vz + vehSlipVz) * dt,
        0.42,
        this.p2Slide.active ? 1.05 : isCrouching ? 1.32 : 1.75,
        wasGrounded,
        null,
        this.p2RidingVehicleId
      );
      this.p2x = THREE.MathUtils.clamp(nextPos.x, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      this.p2z = THREE.MathUtils.clamp(nextPos.z, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
      if (nextPos.grounded && !this.p2Grounded) {
        this.p2SlideJumpActive = false;
        if (this.p2vy < -4) {
          this.p2LandTimer = 0.18;
          this.p2CamLandDip = Math.min(0.24, Math.abs(this.p2vy) * 0.015);
        }
        this.p2FallImmune = false;
      }

      // If P2 slid or walked off the back/side of a moving truck, inherit vehicle momentum into the fall
      if (mountedVeh && !nextPos.ridingVehicleId && this.p2RidingVehicleId === mountedVeh.id) {
        const fwdX = Math.sin(mountedVeh.yaw);
        const fwdZ = Math.cos(mountedVeh.yaw);
        this.p2vx += fwdX * mountedVeh.speed * 0.85 + vehSlipVx;
        this.p2vz += fwdZ * mountedVeh.speed * 0.85 + vehSlipVz;
        this.spawnParticles(this.p2x, this.p2y + 0.3, this.p2z, 0xd6b98c, 5);
      }

      this.p2RidingVehicleId = nextPos.ridingVehicleId;
      this.p2Grounded = nextPos.grounded;
      this.p2y = nextPos.y;
      if (nextPos.hitFloor) this.p2vy = 0;
    }

    const horizSpeed = Math.hypot(this.p2vx, this.p2vz);
    const p2FireHeld = !downed && (this.keys.has('Enter') || this.keys.has('NumpadEnter') || (gp.connected && gp.fireHeld));
    const p2FireJust = !downed && (this.justPressed.has('Enter') || this.justPressed.has('NumpadEnter') || (gp.connected && gp.fireJust));
    const targetRot =
      (!boogied && p2FireHeld) || (!boogied && this.p2BuildMode) || this.p2ShootTimer > 0 || p2Turning
        ? this.p2Yaw + Math.PI
        : this.p2Slide.active
          ? Math.atan2(this.p2Slide.dirX, this.p2Slide.dirZ)
          : hasMove2
            ? Math.atan2(this.p2vx, this.p2vz)
            : this.p2Rig.root.rotation.y;
    let diff = targetRot - this.p2Rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const rawTurn2 = Math.max(-0.28, Math.min(0.28, diff * (horizSpeed > 1.5 ? 0.45 : 0)));
    this.p2TurnLean = THREE.MathUtils.lerp(this.p2TurnLean, rawTurn2, 1 - Math.exp(-10 * dt));
    this.p2PrevMoveYaw = this.p2Rig.root.rotation.y;
    this.p2Rig.root.rotation.y += diff * (1 - Math.exp(-(this.p2Slide.active ? 10 : 11.5) * dt));
    this.p2Rig.root.position.set(this.p2x, this.p2y, this.p2z);
    this.p2Rig.shadowDisc.visible = this.p2Grounded;
    if (this.p2ActiveEmote && (horizSpeed > 0.85 || !this.p2Grounded || this.p2Slide.active || this.p2BuildMode || this.p2IsReloading || p2FireHeld || isCrouching || boogied)) {
      this.stopP2Emote();
    }
    this.p2Rig.heldWeaponGroup.visible = !boogied && !this.p2ActiveEmote;

    if (this.p2PendingHammerSlam > 0) {
      this.p2PendingHammerSlam -= dt;
      if (this.p2PendingHammerSlam <= 0) {
        this.p2PendingHammerSlam = 0;
        this.executeP2ShockwaveHammerSlamImpact();
      }
    }
    let p2ActionProgress = 0;
    if (this.p2ActionAnim) {
      this.p2ActionAnim.timer += dt;
      p2ActionProgress = Math.min(1, this.p2ActionAnim.timer / this.p2ActionAnim.duration);
      if (this.p2ActionAnim.timer >= this.p2ActionAnim.duration) {
        this.p2ActionAnim = null;
      }
    }
    if (this.p2IcySlideTimer > 0) {
      this.p2IcySlideTimer = Math.max(0, this.p2IcySlideTimer - dt);
    }

    if (boogied) {
      this.p2AnimState = 'boogie';
    } else if (this.p2ActionAnim) {
      this.p2AnimState = this.p2ActionAnim.state;
    } else if (this.p2Slide.active) {
      this.p2AnimState = 'slide';
    } else if (this.p2LandTimer > 0) {
      this.p2LandTimer = Math.max(0, this.p2LandTimer - dt);
      p2ActionProgress = 1 - this.p2LandTimer / 0.18;
      this.p2AnimState = 'land';
    } else if (!this.p2Grounded) {
      this.p2AnimState = this.p2vy > 0 ? 'jump' : 'fall';
    } else if (this.p2HitFlashTimer > 0) {
      this.p2HitFlashTimer -= dt;
      this.p2AnimState = 'damage';
    } else if (this.p2BuildMode) {
      this.p2AnimState = 'build';
    } else if (this.p2IsReloading) {
      this.p2AnimState = 'reload';
    } else if (p2FireHeld && this.p2Slots[this.p2ActiveSlot]?.id === 'pickaxe') {
      this.p2AnimState = 'harvest';
    } else if (this.p2ShootTimer > 0) {
      this.p2AnimState = 'shoot';
    } else if (this.p2ActiveEmote) {
      this.p2AnimState = 'emote';
    } else if (isCrouching) {
      this.p2AnimState = 'crouch';
    } else if (this.p2IsTacticalSprinting || horizSpeed > 8.1) {
      this.p2AnimState = 'sprint';
    } else if (horizSpeed > 4.2) {
      this.p2AnimState = 'run';
    } else if (horizSpeed > 0.55) {
      this.p2AnimState = 'walk';
    } else {
      this.p2AnimState = 'idle';
    }

    if (this.p2Grounded && horizSpeed > 1.0 && !this.p2Slide.active) {
      this.p2FootstepAccum += horizSpeed * dt;
      const stepDist = this.p2IsTacticalSprinting ? 2.55 : horizSpeed > 4.2 ? 2.3 : 1.9;
      if (this.p2FootstepAccum > stepDist) {
        this.p2FootstepAccum = 0;
        this.audio.playFootstep(this.footstepSurfaceAt(this.p2x, this.p2z, this.p2y));
      }
    }

    const isPickaxe = this.p2Slots[this.p2ActiveSlot]?.id === 'pickaxe';
    const p2RigYaw = this.p2Rig.root.rotation.y;
    const p2SinY = Math.sin(p2RigYaw);
    const p2CosY = Math.cos(p2RigYaw);
    const p2InvSpd = horizSpeed > 0.25 ? 1 / horizSpeed : 0;
    const p2LocalZ = p2InvSpd ? (this.p2vx * p2SinY + this.p2vz * p2CosY) * p2InvSpd : 1;
    const p2LocalX = p2InvSpd ? (this.p2vx * p2CosY - this.p2vz * p2SinY) * p2InvSpd : 0;
    animateCharacterRig(
      this.p2Rig,
      this.p2AnimState,
      this.elapsed + 0.5,
      this.p2Pitch,
      isPickaxe,
      boogied,
      this.p2ActiveEmote,
      dt,
      Math.min(1, this.p2ShootTimer / 0.14),
      p2ActionProgress,
      horizSpeed,
      this.p2TurnLean,
      resolveWeaponAnimStyle(this.p2Slots[this.p2ActiveSlot]),
      p2LocalX,
      p2LocalZ
    );

    if (!allowCombat || downed) return;

    this.p2FireCooldown = Math.max(0, this.p2FireCooldown - dt);
    if (boogied) return;

    // Auto-collect ammo/materials/forage for P2
    for (const p of this.pickups) {
      if (p.collected) continue;
      if ((p.kind === 'ammo' || p.kind === 'material') && Math.hypot(p.x - this.p2x, p.z - this.p2z) < 2.0 && Math.abs(p.y - this.p2y) < 2.2) {
        if (p.kind === 'ammo' && p.ammoType && p.ammoAmount) this.p2Ammo[p.ammoType] += p.ammoAmount;
        if (p.kind === 'material' && p.materialType && p.materialAmount) this.p2Materials[p.materialType] += p.materialAmount;
        p.collected = true;
        this.worldScene.remove(p.mesh);
        this.audio.playPickup();
      }
    }

    if (this.p2BuildMode) {
      const place = snapToBuildGrid(this.p2x, this.p2y, this.p2z, this.p2Yaw, this.p2SelectedBuildPiece, this.terrainHeightFn, this.p2Pitch);
      this.p2BuildPreviewGroup.visible = true;
      if (!this.p2BuildPreviewInitialized) {
        this.p2BuildPreviewGroup.position.set(place.x, place.y, place.z);
        this.p2BuildPreviewInitialized = true;
      } else {
        this.p2BuildPreviewGroup.position.lerp(_v1.set(place.x, place.y, place.z), 1 - Math.exp(-36 * dt));
      }
      this.p2BuildPreviewGroup.rotation.y = place.rotY;
      (Object.keys(this.p2BuildPreviewMeshes) as BuildPieceType[]).forEach((k) => {
        this.p2BuildPreviewMeshes[k].visible = k === place.piece;
      });
      const occupied = this.placedStructures.some((s) => s.key === place.key);
      let canAfford = this.activeGameMode === 'arena_1v1';
      if (!canAfford) {
        const nextMat = resolveNextAvailableMaterial(this.p2Materials, this.p2SelectedMaterial);
        if (nextMat.switched) {
          this.p2SelectedMaterial = nextMat.material;
          this.audio.playMenuClick();
        }
        canAfford = nextMat.canAfford;
      }
      const valid = !occupied && canAfford;
      this.p2BuildPreviewMat.color.setHex(valid ? 0xfacc15 : 0xef4444);
      if ((p2FireJust || (p2FireHeld && this.p2BuildCooldown <= 0)) && valid) {
        this.placeStructure(place, this.p2SelectedMaterial, 'player2');
        this.p2BuildCooldown = 0.045;
      }
      return;
    }
    this.p2BuildPreviewGroup.visible = false;
    this.p2BuildPreviewInitialized = false;

    if (this.p2IsReloading) {
      this.p2ReloadTimer -= dt;
      if (this.p2ReloadTimer <= 0) {
        this.p2IsReloading = false;
        const item = this.p2Slots[this.p2ActiveSlot];
        if (item) {
          const res = reloadWeaponItem(item, this.p2Ammo);
          this.p2Slots[this.p2ActiveSlot] = res.item;
          this.p2Ammo = res.ammo;
        }
      }
      return;
    }

    if (this.p2IsUsingConsumable) {
      this.p2ConsumableTimer -= dt;
      if (Math.hypot(this.p2vx, this.p2vz) > 2.0) {
        this.p2IsUsingConsumable = false;
      } else if (this.p2ConsumableTimer <= 0) {
        this.p2IsUsingConsumable = false;
        const item = this.p2Slots[this.p2ActiveSlot];
        if (item && item.kind === 'consumable') {
          const res = applyConsumable(this.p2Health, this.p2Shield, item.id as ConsumableId);
          this.p2Health = res.health;
          this.p2Shield = res.shield;
          item.count -= 1;
          if (item.count <= 0) {
            this.p2Slots[this.p2ActiveSlot] = null;
            this.refreshP2HeldWeaponMesh();
          }
          this.audio.playPickup();
        }
      }
      return;
    }

    const active2 = this.p2Slots[this.p2ActiveSlot];
    if (!active2) return;
    if (active2.kind === 'consumable') {
      if (p2FireJust && canUseConsumable(this.p2Health, this.p2Shield, active2.id as ConsumableId)) {
        const def = CONSUMABLE_DEFS[active2.id as ConsumableId];
        this.p2IsUsingConsumable = true;
        this.p2ConsumableTotal = def.useTime;
        this.p2ConsumableTimer = def.useTime;
      }
      return;
    }

    const def = WEAPON_DEFS[active2.id as WeaponId];
    const wantsFire = def.auto ? p2FireHeld : p2FireJust;
    if (wantsFire && this.p2FireCooldown <= 0) {
      if (def.id === 'pickaxe') {
        this.p2FireCooldown = 1 / def.fireRate;
        for (const h of this.builtWorld.harvestables) {
          if (h.destroyed) continue;
          if (Math.hypot(h.x - this.p2x, h.z - this.p2z) < WEAPON_DEFS.pickaxe.range + h.radius) {
            h.hp = Math.max(0, h.hp - 50);
            h.shakeTimer = 0.22;
            this.p2Materials[h.materialType] += h.yieldPerHit;
            this.audio.playHarvestHit(false);
            this.spawnParticles(h.x, h.y + 1.2, h.z, 0xd97706, 6);
            if (h.hp <= 0) {
              h.destroyed = true;
              h.mesh.visible = false;
              if (h.colliderId) this.removeColliderById(h.colliderId);
            }
            break;
          }
        }
      } else if (def.infiniteUses || active2.ammoInMag > 0) {
        this.p2FireCooldown = 1 / def.fireRate;
        this.fireP2ActiveWeapon();
      } else {
        this.tryStartP2Reload();
      }
    }
  }

  private fireP2ActiveWeapon(): void {
    const item = this.p2Slots[this.p2ActiveSlot];
    if (!item || item.kind !== 'weapon') return;
    const def = WEAPON_DEFS[item.id as WeaponId];
    if (!def.infiniteUses && item.ammoInMag <= 0) return;

    if (def.id === 'shockwave_hammer') {
      this.p2ActionAnim = { state: 'hammer_slam', timer: 0, duration: 0.56 };
      this.p2PendingHammerSlam = 0.14;
      this.p2ShootTimer = 0.3;
      this.p2vy = Math.max(this.p2vy, 6.2);
      this.p2Grounded = false;
      this.p2FallImmune = true;
      return;
    }

    if (def.id === 'infinity_blade') {
      this.audio.playGunshot('infinity_blade', 1);
      this.p2ActionAnim = { state: 'blade_slash', timer: 0, duration: 0.36 };
      this.p2ShootTimer = 0.26;
      const dir = _v3;
      this.p2Cam.getWorldDirection(dir);
      const hLen = Math.hypot(dir.x, dir.z) || 1;
      this.p2vx = (dir.x / hLen) * 28.0;
      this.p2vy = Math.max(this.p2vy, 9.0);
      this.p2vz = (dir.z / hLen) * 28.0;
      this.p2Grounded = false;
      this.p2FallImmune = true;
      const cx = this.p2x + dir.x * 3.0;
      const cz = this.p2z + dir.z * 3.0;
      this.spawnShockwaveDome(cx, this.p2y + 0.4, cz, 0x38bdf8, 6.2, 0.24);
      this.spawnShockwaveRing(cx, this.p2y + 0.9, cz, 0x7dd3fc, 9.2);
      this.spawnParticles(cx, this.p2y + 1.0, cz, 0xe0f2fe, 24);
      for (const bot of this.bots) {
        if (!bot.alive || bot.state === 'WAITING') continue;
        if (Math.hypot(bot.x - cx, bot.z - cz) <= 8.5 && Math.abs(bot.y - this.p2y) <= 4.2) {
          this.damageBot(bot, 95, 'player2', 'Infinity Blade', false, bot.x, bot.y + 1.1, bot.z, 'PLAYER 2');
        }
      }
      return;
    }

    if (!def.infiniteUses) item.ammoInMag -= 1;
    this.p2ShootTimer = 0.16;
    if (def.id === 'shockwave_grenade' || def.id === 'boogie_bomb') {
      this.p2ActionAnim = { state: 'shockwave_throw', timer: 0, duration: 0.34 };
    }
    this.audio.playGunshot(def.id, 1);
    const kick2 = computeWeaponRecoilKick(def.id, this.p2GamepadSnap.connected && this.p2GamepadSnap.aimHeld);
    this.p2RecoilPitch = Math.max(-0.22, this.p2RecoilPitch + kick2.pitchKick);
    this.p2RecoilYaw = THREE.MathUtils.clamp(this.p2RecoilYaw + kick2.yawKick, -0.1, 0.1);

    this.p2Rig.handSocket.getWorldPosition(_v1);
    const camOrigin = _v2.copy(this.p2Cam.position);
    const camDir = _v3;
    this.p2Cam.getWorldDirection(camDir);

    if (def.id === 'flint_knock' || def.selfKnockback) {
      const imp = computeFlintKnockImpulse(camDir.x, camDir.y, camDir.z, this.keys.has('ControlRight'));
      if (imp.grantFallImmunity) {
        this.p2vx += imp.vx;
        this.p2vy = Math.max(this.p2vy + imp.vy, imp.vy);
        this.p2vz += imp.vz;
        this.p2Grounded = false;
        this.p2FallImmune = true;
        this.p2RidingRocketId = null;
        this.spawnParticles(_v1.x, _v1.y, _v1.z, 0xe5e7eb, 14);
      }
    }
    if (def.hopBoost) {
      this.p2vy = Math.max(this.p2vy, 8.2);
      this.p2Grounded = false;
      this.p2FallImmune = true;
      this.spawnParticles(this.p2x, this.p2y + 0.2, this.p2z, 0x00e5ff, 8);
    }

    if (def.id === 'grappler' || def.id === 'icy_grappler') {
      let bestT = def.range;
      let hit = false;
      for (const col of this.builtWorld.colliders) {
        const t = this.rayIntersectBox(camOrigin, camDir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
        if (t !== null && t > 0.5 && t < bestT) {
          bestT = t;
          hit = true;
        }
      }
      if (!hit) {
        for (let step = 3; step <= def.range; step += 2) {
          const sx = camOrigin.x + camDir.x * step;
          const sy = camOrigin.y + camDir.y * step;
          const sz = camOrigin.z + camDir.z * step;
          if (sy <= this.terrainHeightAt(sx, sz) + 0.15) {
            bestT = step;
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        const hx = camOrigin.x + camDir.x * bestT;
        const hy = camOrigin.y + camDir.y * bestT;
        const hz = camOrigin.z + camDir.z * bestT;
        this.clearGrapple(true);
        const ropeGeo = new THREE.BufferGeometry().setFromPoints([
          _v1.clone(),
          new THREE.Vector3(hx, hy, hz),
        ]);
        const ropeMat = new THREE.LineBasicMaterial({ color: def.id === 'icy_grappler' ? 0xbae6fd : 0x38e4ff, transparent: true, opacity: 0.95 });
        const line = new THREE.Line(ropeGeo, ropeMat);
        this.worldScene.add(line);
        this.p2Grapple = { targetX: hx, targetY: hy, targetZ: hz, line, elapsed: 0, isIcy: def.id === 'icy_grappler' };
        this.p2Grounded = false;
        this.p2FallImmune = true;
        this.p2RidingRocketId = null;
        this.audio.playGrappleAttach();
        this.spawnParticles(hx, hy, hz, def.id === 'icy_grappler' ? 0xbae6fd : 0x38e4ff, 14);
      } else {
        if (!def.infiniteUses) item.ammoInMag += 1;
        this.p2FireCooldown = 0.25;
      }
    } else if (def.projectileSpeed) {
      const kind: ProjectileEntity['kind'] =
        def.id === 'boogie_bomb'
          ? 'boogie'
          : def.id === 'shockwave_grenade'
            ? 'shockwave'
            : def.id === 'boom_sniper'
              ? 'boom_bolt'
              : def.id === 'chug_cannon'
                ? 'chug_splash'
                : def.id === 'grenade_launcher'
                  ? 'grenade'
                  : 'rocket';
      const rMesh = new THREE.Mesh(
        kind === 'boogie' || kind === 'shockwave' || kind === 'chug_splash'
          ? new THREE.SphereGeometry(kind === 'chug_splash' ? 0.24 : 0.18, 8, 8)
          : kind === 'grenade'
            ? new THREE.SphereGeometry(0.14, 7, 6)
            : new THREE.CylinderGeometry(0.1, 0.1, 0.72, 6),
        new THREE.MeshBasicMaterial({
          color:
            kind === 'boogie'
              ? 0xd946ef
              : kind === 'shockwave'
                ? 0x38e4ff
                : kind === 'chug_splash'
                  ? 0x00e5ff
                  : kind === 'boom_bolt'
                    ? 0xf97316
                    : kind === 'grenade'
                      ? 0x84cc16
                      : 0xf97316,
        })
      );
      if (kind === 'rocket' || kind === 'boom_bolt') rMesh.rotation.x = Math.PI / 2;
      rMesh.position.copy(_v1).addScaledVector(camDir, 0.85);
      rMesh.lookAt(rMesh.position.clone().add(camDir));
      this.worldScene.add(rMesh);
      this.projectiles.push({
        uid: `proj_${++this.projectileSeq}`,
        kind,
        mesh: rMesh,
        x: rMesh.position.x,
        y: rMesh.position.y,
        z: rMesh.position.z,
        vx: camDir.x * def.projectileSpeed,
        vy: camDir.y * def.projectileSpeed + (kind === 'boogie' || kind === 'shockwave' || kind === 'chug_splash' ? 5.6 : kind === 'grenade' ? 4.8 : 0),
        vz: camDir.z * def.projectileSpeed,
        gravity: kind === 'boogie' || kind === 'shockwave' || kind === 'chug_splash' ? 16 : kind === 'grenade' ? 18 : 0,
        weaponName: def.name,
        age: 0,
        ownerId: 'player2',
        damage: Math.round(def.damage * RARITY_MULT[item.rarity]),
        splashRadius: def.splashRadius ?? 6.0,
        structureDamage: def.structureDamage,
        launchDirX: camDir.x,
        launchDirZ: camDir.z,
      });
    } else {
      for (let p = 0; p < def.pellets; p++) {
        const dx = camDir.x + (Math.random() - 0.5) * def.spread;
        const dy = camDir.y + (Math.random() - 0.5) * def.spread;
        const dz = camDir.z + (Math.random() - 0.5) * def.spread;
        const rayDir = new THREE.Vector3(dx, dy, dz).normalize();
        this.performHitscanShot('player2', def.id, item.rarity, camOrigin, rayDir, def.range, _v1);
      }
    }

    if (!def.infiniteUses && item.ammoInMag === 0) {
      if (def.id === 'boogie_bomb' || def.id === 'shockwave_grenade' || def.id === 'grappler') {
        this.p2Slots[this.p2ActiveSlot] = null;
        this.refreshP2HeldWeaponMesh();
      } else {
        this.tryStartP2Reload();
      }
    }
  }

  private tryStartP2Reload(): void {
    if (this.p2IsReloading || this.p2IsUsingConsumable || this.p2BuildMode) return;
    const item = this.p2Slots[this.p2ActiveSlot];
    if (!item || item.kind !== 'weapon') return;
    const def = WEAPON_DEFS[item.id as WeaponId];
    if (def.ammoType === 'none' || item.ammoInMag >= def.magSize) return;
    if (this.p2Ammo[def.ammoType] <= 0) return;
    this.p2IsReloading = true;
    this.p2ReloadTotal = def.reloadTime;
    this.p2ReloadTimer = def.reloadTime;
    this.audio.playReload();
  }

  private tryP2Interact(): void {
    // 0a. Exit active vehicle cleanly
    if (this.p2ActiveVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.p2ActiveVehicleId);
      this.p2ActiveVehicleId = null;
      if (v) {
        const sideOffset = v.kind === 'pickup' ? 2.4 : 1.55;
        const exitX = v.x - Math.cos(v.yaw) * sideOffset;
        const exitZ = v.z + Math.sin(v.yaw) * sideOffset;
        this.p2x = THREE.MathUtils.clamp(exitX, -ISLAND_HALF_SIZE + 4, ISLAND_HALF_SIZE - 4);
        this.p2z = THREE.MathUtils.clamp(exitZ, -ISLAND_HALF_SIZE + 4, ISLAND_HALF_SIZE - 4);
        this.p2y = Math.max(v.y, groundHeightAt(this.p2x, this.p2z, this.activeMapId));
        this.p2vx = 0;
        this.p2vy = 0;
        this.p2vz = 0;
        this.p2Grounded = true;
        v.boosting = false;
      }
      this.p2Rig.root.visible = true;
      this.p2Rig.heldWeaponGroup.visible = true;
      this.p2Rig.shadowDisc.visible = true;
      this.p2Rig.root.rotation.set(0, this.p2Yaw + Math.PI, 0);
      return;
    }

    if (this.activeGameMode === 'arena_1v1') {
      const wallHit = this.raycastArenaWeaponWall(this.p2Cam, 0, 0);
      if (wallHit) {
        this.grantWallEntryToP2(wallHit.entry, wallHit.point);
        return;
      }
    }
    // Chests require holding [.] or Gamepad X for 1.5s (handled in updateChests)
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(c.x - this.p2x, c.z - this.p2z) < 3.4 && Math.abs(c.y - this.p2y) < 2.6) {
        this.p2ChestHoldTargetId = c.id;
        return;
      }
    }
    // Enter nearby drivable vehicle (cannot steal one P1 is driving)
    for (const v of this.vehicles) {
      if (this.activeVehicleId === v.id) continue;
      const enterR = v.kind === 'pickup' ? 4.4 : 3.6;
      if (Math.hypot(v.x - this.p2x, v.z - this.p2z) < enterR && Math.abs(v.y - this.p2y) < 2.8) {
        this.p2ActiveVehicleId = v.id;
        this.p2RidingVehicleId = null;
        this.p2BuildMode = false;
        this.stopP2Emote();
        this.p2Yaw = v.yaw + Math.PI;
        this.p2Pitch = 0.14;
        this.showEventBanner(`P2 ${VEHICLE_SPECS[v.kind].name.toUpperCase()} — [.] / X EXIT`);
        return;
      }
    }
    let closest: LootPickup | null = null;
    let bestD = 3.4;
    for (const p of this.pickups) {
      if (p.collected) continue;
      const d = Math.hypot(p.x - this.p2x, p.z - this.p2z);
      if (d < bestD && Math.abs(p.y - this.p2y) < 2.6) {
        bestD = d;
        closest = p;
      }
    }
    if (closest) {
      if (closest.kind === 'ammo' && closest.ammoType && closest.ammoAmount) {
        this.p2Ammo[closest.ammoType] += closest.ammoAmount;
      } else if (closest.kind === 'material' && closest.materialType && closest.materialAmount) {
        this.p2Materials[closest.materialType] += closest.materialAmount;
      } else if (closest.item) {
        const res = addItemToInventory(this.p2Slots, closest.item, this.p2ActiveSlot);
        this.p2Slots = res.slots;
        if (this.p2ActiveSlot === 0) this.p2ActiveSlot = res.placedSlot;
        if (res.replaced) {
          this.spawnPickup(this.p2x, this.p2y, this.p2z, res.replaced.kind, res.replaced);
        }
        if (closest.item.kind === 'weapon') {
          const def = WEAPON_DEFS[closest.item.id as WeaponId];
          if (def.ammoType !== 'none') this.p2Ammo[def.ammoType] += def.magSize;
        }
        this.refreshP2HeldWeaponMesh();
      }
      closest.collected = true;
      this.worldScene.remove(closest.mesh);
      this.audio.playPickup();
    }
  }

  private updatePlayer2Camera(dt: number): void {
    const isSkydivingNow = this.p2Dropping && !this.p2IsGliding;
    const isScoped = this.isP2ScopedNow();
    const activeVeh = this.p2ActiveVehicleId ? this.vehicles.find((veh) => veh.id === this.p2ActiveVehicleId) : null;
    const vehSpec = activeVeh ? VEHICLE_SPECS[activeVeh.kind] : null;
    const moveBoostFov = this.p2Slide.active ? 11.5 : this.p2SlideJumpActive ? 11.0 : this.p2IsTacticalSprinting ? 6.5 : 0;
    const targetFov = isScoped ? 26 : isSkydivingNow ? 78 : this.p2IsGliding ? 74 : 68 + moveBoostFov;
    this.p2CurrentFov = THREE.MathUtils.lerp(this.p2CurrentFov, targetFov, 1 - Math.exp(-10 * dt));
    if (Math.abs(this.p2Cam.fov - this.p2CurrentFov) > 0.05) {
      this.p2Cam.fov = this.p2CurrentFov;
      this.p2Cam.updateProjectionMatrix();
    }
    if (isScoped || (vehSpec && !vehSpec.riderVisible)) {
      this.p2Rig.root.visible = false;
    } else if (this.p2Alive && !this.eliminationDrones.some((d) => d.targetRig === this.p2Rig)) {
      this.p2Rig.root.visible = true;
    }
    const desiredDist = vehSpec
      ? vehSpec.cameraDist
      : isScoped
        ? -0.45
        : isSkydivingNow
          ? 5.6
          : this.p2IsGliding
            ? 5.2
            : this.p2Slide.active
              ? 3.35
              : 3.75;
    const isCrouch2 = this.p2Downed || this.keys.has('ControlRight') || this.p2CrouchToggled;
    const targetEyeH = vehSpec
      ? vehSpec.cameraHeight
      : this.p2Slide.active
        ? 0.8
        : isCrouch2
          ? 1.12
          : isScoped
            ? 1.66
            : this.p2IsTacticalSprinting
              ? 1.44
              : 1.56;
    this.p2CamEyeH = THREE.MathUtils.lerp(this.p2CamEyeH, targetEyeH, 1 - Math.exp(-12 * dt));
    this.p2CamLandDip = THREE.MathUtils.lerp(this.p2CamLandDip, 0, 1 - Math.exp(-11 * dt));
    const p2Speed = Math.hypot(this.p2vx, this.p2vz);
    let bobY = 0;
    if (!vehSpec && !isScoped && this.p2Grounded && !this.p2Slide.active && p2Speed > 1.2) {
      this.p2CamBobPhase += dt * (this.p2IsTacticalSprinting ? 13.4 : 9.4);
      bobY = Math.sin(this.p2CamBobPhase) * (this.p2IsTacticalSprinting ? 0.048 : 0.022);
    }
    const eyeH = this.p2CamEyeH - this.p2CamLandDip + bobY;
    const shoulder = vehSpec || isScoped ? 0 : 0.48;
    const viewYaw = this.p2Yaw + this.p2RecoilYaw;
    const viewPitch = THREE.MathUtils.clamp(this.p2Pitch + this.p2RecoilPitch, -0.95, 1.05);
    const anchorX = this.p2x + Math.cos(viewYaw) * shoulder;
    const anchorY = this.p2y + eyeH;
    const anchorZ = this.p2z - Math.sin(viewYaw) * shoulder;
    const backX = Math.sin(viewYaw) * Math.cos(viewPitch);
    const backY = Math.sin(viewPitch);
    const backZ = Math.cos(viewYaw) * Math.cos(viewPitch);
    let safeDist = desiredDist;
    const camAnchor = new THREE.Vector3(anchorX, anchorY, anchorZ);
    const camBackDir = new THREE.Vector3(backX, backY, backZ).normalize();
    if (!isScoped) {
      for (const col of this.builtWorld.colliders) {
        if (col.isRamp) continue;
        const t = this.rayIntersectBox(camAnchor, camBackDir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
        if (t !== null && t > 0.15 && t < safeDist) safeDist = Math.max(0.45, t - 0.25);
      }
    }
    this.p2CameraDist = isScoped ? safeDist : THREE.MathUtils.lerp(this.p2CameraDist, safeDist, 1 - Math.exp(-14 * dt));
    let camX = anchorX + camBackDir.x * this.p2CameraDist;
    let camY = anchorY + camBackDir.y * this.p2CameraDist;
    let camZ = anchorZ + camBackDir.z * this.p2CameraDist;
    const minCamY = this.terrainHeightAt(camX, camZ) + 0.4;
    if (camY < minCamY) camY = minCamY;
    this.p2Cam.position.set(camX, camY, camZ);
    this.p2Cam.lookAt(anchorX - camBackDir.x * 16, anchorY - camBackDir.y * 16, anchorZ - camBackDir.z * 16);
    const targetRoll2 = this.p2Slide.active ? 0.042 : -this.p2TurnLean * 0.055;
    this.p2CamRoll = THREE.MathUtils.lerp(this.p2CamRoll, targetRoll2, 1 - Math.exp(-10 * dt));
    if (Math.abs(this.p2CamRoll) > 0.0005 && !isScoped && !vehSpec) {
      this.p2Cam.rotateZ(this.p2CamRoll);
    }
  }

  private isExtraPlayerScopedNow(ep: (typeof this.extraPlayers)[number]): boolean {
    if (!ep.alive || ep.buildMode || !ep.gamepadSnap.connected || !ep.gamepadSnap.aimHeld) return false;
    const item = ep.slots[ep.activeSlot];
    if (!item || item.kind !== 'weapon') return false;
    return !!WEAPON_DEFS[item.id as WeaponId].scoped;
  }

  private updateExtraPlayer(ep: (typeof this.extraPlayers)[number], dt: number, allowCombat: boolean): void {
    const gp = ep.gamepadSnap;
    const scoped = this.isExtraPlayerScopedNow(ep);
    if (gp.connected) {
      const sens = 2.4 * this.settings.sensitivity * (scoped ? 0.45 : 1.0);
      const aa = applyControllerAimAssist({
        lookRight: gp.lookRight,
        lookDown: gp.lookDown,
        yaw: ep.yaw,
        pitch: ep.pitch,
        originX: ep.x,
        originY: ep.y + 1.5,
        originZ: ep.z,
        targets: this.getAimAssistTargets(),
        isAiming: gp.aimHeld,
        dt,
        enabled: this.settings.aimAssist !== false,
      });
      ep.yaw += -aa.lookRight * sens * dt + aa.yawPull;
      ep.pitch = THREE.MathUtils.clamp(ep.pitch + aa.lookDown * sens * 0.72 * dt + aa.pitchPull, -0.95, 1.05);
    }

    if (ep.dropping) {
      ep.skydiveElapsed += dt;
      const gY = Math.max(WATER_LEVEL, groundHeightAt(ep.x, ep.z, this.activeMapId));
      const alt = Math.max(0, ep.y - gY);
      if (alt <= GLIDER_AUTO_DEPLOY_ALTITUDE && !ep.isGliding && ep.vy < -6) {
        ep.isGliding = true;
      }
      const fastDive = !ep.isGliding && gp.connected && gp.moveForward > 0.4;
      ep.rig.glider.visible = ep.isGliding;
      const moveSpeed = ep.isGliding ? 23.0 : fastDive ? 22.0 : 18.0;
      const fallSpeed = ep.isGliding ? -7.2 : fastDive ? -18.8 : -14.0;
      let mx = gp.connected ? gp.moveRight : 0;
      let mz = gp.connected ? -gp.moveForward : 0;
      if (Math.hypot(mx, mz) > 0.05) {
        const len = Math.max(1, Math.hypot(mx, mz));
        mx /= len;
        mz /= len;
        const sin = Math.sin(ep.yaw);
        const cos = Math.cos(ep.yaw);
        ep.x += (mx * cos + mz * sin) * moveSpeed * dt;
        ep.z += (-mx * sin + mz * cos) * moveSpeed * dt;
      }
      if (ep.vy > 0) ep.vy -= 22.0 * dt;
      else ep.vy = THREE.MathUtils.lerp(ep.vy, fallSpeed, 1 - Math.exp(-4.5 * dt));
      ep.y += ep.vy * dt;
      const landY = Math.max(WATER_LEVEL + 0.1, groundHeightAt(ep.x, ep.z, this.activeMapId));
      if (ep.y <= landY) {
        ep.y = landY;
        ep.vy = 0;
        ep.grounded = true;
        ep.dropping = false;
        ep.isGliding = false;
        ep.skydiveElapsed = 0;
        ep.rig.glider.visible = false;
        ep.rig.heldWeaponGroup.visible = true;
        ep.landTimer = 0.22;
      }
      ep.rig.root.position.set(ep.x, ep.y, ep.z);
      ep.rig.root.rotation.y = ep.yaw + Math.PI;
      ep.rig.shadowDisc.visible = false;
      ep.rig.heldWeaponGroup.visible = false;
      animateCharacterRig(ep.rig, ep.isGliding ? 'fall' : 'skydive', this.elapsed + ep.slotNum * 0.4, 0, false, false, null, dt);
      return;
    }

    const boogied = ep.boogieTimer > 0;
    const sprintHeld = gp.connected && (gp.sprintHeld || gp.boostHeld);
    if (sprintHeld) ep.crouchToggled = false;
    const isCrouching = !boogied && ep.crouchToggled;
    const isSprinting = !boogied && sprintHeld && !isCrouching;
    const wadingInWater = isInWater(ep.x, ep.z, this.activeMapId) && ep.y < WATER_LEVEL + 0.55;
    const baseSpeed = boogied ? 3.2 : isCrouching ? 3.8 : isSprinting ? 9.4 : 6.5;
    const maxSpeed = wadingInWater ? baseSpeed * 0.62 : baseSpeed;

    let mx = gp.connected ? gp.moveRight : 0;
    let mz = gp.connected ? -gp.moveForward : 0;
    const moving = Math.hypot(mx, mz) > 0.05;
    if (moving) {
      const len = Math.max(1, Math.hypot(mx, mz));
      mx /= len;
      mz /= len;
      const sin = Math.sin(ep.yaw);
      const cos = Math.cos(ep.yaw);
      const wx = mx * cos + mz * sin;
      const wz = -mx * sin + mz * cos;
      const accel = ep.grounded ? 18 : 7;
      ep.vx = THREE.MathUtils.lerp(ep.vx, wx * maxSpeed, 1 - Math.exp(-accel * dt));
      ep.vz = THREE.MathUtils.lerp(ep.vz, wz * maxSpeed, 1 - Math.exp(-accel * dt));
    } else {
      const friction = ep.grounded ? 16 : 3;
      ep.vx = THREE.MathUtils.lerp(ep.vx, 0, 1 - Math.exp(-friction * dt));
      ep.vz = THREE.MathUtils.lerp(ep.vz, 0, 1 - Math.exp(-friction * dt));
    }

    if (ep.grounded) ep.coyote = 0.1;
    else ep.coyote = Math.max(0, ep.coyote - dt);
    if (gp.connected && gp.jumpJust) {
      ep.crouchToggled = false;
      ep.jumpBuffer = 0.12;
    } else {
      ep.jumpBuffer = Math.max(0, ep.jumpBuffer - dt);
    }
    if (ep.jumpBuffer > 0 && ep.coyote > 0) {
      ep.vy = 9.2;
      ep.grounded = false;
      ep.coyote = 0;
      ep.jumpBuffer = 0;
      this.audio.playJump();
    }

    ep.vy -= 23.0 * dt;
    const nextPos = this.moveAndCollideActor(ep.x, ep.y, ep.z, ep.vx * dt, ep.vy * dt, ep.vz * dt, 0.42, 1.75, ep.grounded);
    ep.x = THREE.MathUtils.clamp(nextPos.x, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
    ep.z = THREE.MathUtils.clamp(nextPos.z, -ISLAND_HALF_SIZE + 2, ISLAND_HALF_SIZE - 2);
    if (nextPos.grounded && !ep.grounded && ep.vy < -4) ep.landTimer = 0.16;
    ep.grounded = nextPos.grounded;
    ep.y = nextPos.y;
    if (nextPos.hitFloor) ep.vy = 0;

    const fireHeld = gp.connected && gp.fireHeld;
    const fireJust = gp.connected && gp.fireJust;
    const turning = gp.connected && Math.abs(gp.lookRight) > 0.12;
    const targetRot =
      (!boogied && fireHeld) || (!boogied && ep.buildMode) || ep.shootTimer > 0 || turning
        ? ep.yaw + Math.PI
        : moving
          ? Math.atan2(ep.vx, ep.vz)
          : ep.rig.root.rotation.y;
    let diff = targetRot - ep.rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ep.rig.root.rotation.y += diff * (1 - Math.exp(-14 * dt));
    ep.rig.root.position.set(ep.x, ep.y, ep.z);
    ep.rig.shadowDisc.visible = ep.grounded;
    const horizSpeed = Math.hypot(ep.vx, ep.vz);
    if (ep.activeEmote && (horizSpeed > 0.85 || !ep.grounded || ep.buildMode || ep.isReloading || fireHeld || isCrouching || boogied)) {
      ep.activeEmote = null;
    }
    ep.rig.heldWeaponGroup.visible = !boogied && !ep.activeEmote;

    if (boogied) ep.animState = 'boogie';
    else if (ep.landTimer > 0) {
      ep.landTimer -= dt;
      ep.animState = 'land';
    } else if (!ep.grounded) ep.animState = ep.vy > 0 ? 'jump' : 'fall';
    else if (ep.hitFlashTimer > 0) {
      ep.hitFlashTimer -= dt;
      ep.animState = 'damage';
    } else if (ep.buildMode) ep.animState = 'build';
    else if (ep.isReloading) ep.animState = 'reload';
    else if (fireHeld && ep.slots[ep.activeSlot]?.id === 'pickaxe') ep.animState = 'harvest';
    else if (ep.shootTimer > 0) ep.animState = 'shoot';
    else if (ep.activeEmote) ep.animState = 'emote';
    else if (isCrouching) ep.animState = 'crouch';
    else if (horizSpeed > 7.5) ep.animState = 'sprint';
    else if (horizSpeed > 4.2) ep.animState = 'run';
    else if (horizSpeed > 0.7) ep.animState = 'walk';
    else ep.animState = 'idle';

    const epRigYaw = ep.rig.root.rotation.y;
    const epSinY = Math.sin(epRigYaw);
    const epCosY = Math.cos(epRigYaw);
    const epInvSpd = horizSpeed > 0.25 ? 1 / horizSpeed : 0;
    const epLocalZ = epInvSpd ? (ep.vx * epSinY + ep.vz * epCosY) * epInvSpd : 1;
    const epLocalX = epInvSpd ? (ep.vx * epCosY - ep.vz * epSinY) * epInvSpd : 0;
    animateCharacterRig(
      ep.rig,
      ep.animState,
      this.elapsed + ep.slotNum * 0.4,
      ep.pitch,
      ep.slots[ep.activeSlot]?.id === 'pickaxe',
      boogied,
      ep.activeEmote,
      dt,
      Math.min(1, ep.shootTimer / 0.14),
      0,
      horizSpeed,
      0,
      resolveWeaponAnimStyle(ep.slots[ep.activeSlot]),
      epLocalX,
      epLocalZ
    );

    if (!allowCombat || boogied) return;
    ep.fireCooldown = Math.max(0, ep.fireCooldown - dt);

    // Auto-collect ammo/materials
    for (const p of this.pickups) {
      if (p.collected) continue;
      if ((p.kind === 'ammo' || p.kind === 'material') && Math.hypot(p.x - ep.x, p.z - ep.z) < 2.0 && Math.abs(p.y - ep.y) < 2.2) {
        if (p.kind === 'ammo' && p.ammoType && p.ammoAmount) ep.ammo[p.ammoType] += p.ammoAmount;
        if (p.kind === 'material' && p.materialType && p.materialAmount) ep.materials[p.materialType] += p.materialAmount;
        p.collected = true;
        this.worldScene.remove(p.mesh);
        this.audio.playPickup();
      }
    }

    if (ep.buildMode) {
      const place = snapToBuildGrid(ep.x, ep.y, ep.z, ep.yaw, ep.selectedBuildPiece, this.terrainHeightFn, ep.pitch);
      ep.buildPreviewGroup.visible = true;
      ep.buildPreviewGroup.position.lerp(_v1.set(place.x, place.y, place.z), 1 - Math.exp(-36 * dt));
      ep.buildPreviewGroup.rotation.y = place.rotY;
      (Object.keys(ep.buildPreviewMeshes) as BuildPieceType[]).forEach((k) => {
        ep.buildPreviewMeshes[k].visible = k === place.piece;
      });
      const occupied = this.placedStructures.some((s) => s.key === place.key);
      let canAfford = this.activeGameMode === 'arena_1v1';
      if (!canAfford) {
        const nextMat = resolveNextAvailableMaterial(ep.materials, ep.selectedMaterial);
        if (nextMat.switched) ep.selectedMaterial = nextMat.material;
        canAfford = nextMat.canAfford;
      }
      const valid = !occupied && canAfford;
      ep.buildPreviewMat.color.setHex(valid ? (ep.slotNum === 3 ? 0x4ade80 : 0xf472b6) : 0xef4444);
      if ((fireJust || (fireHeld && ep.buildCooldown <= 0)) && valid) {
        this.placeStructure(place, ep.selectedMaterial, ep.slotNum === 3 ? 'player3' : 'player4');
        ep.buildCooldown = 0.045;
      }
      return;
    }
    ep.buildPreviewGroup.visible = false;

    if (ep.isReloading) {
      ep.reloadTimer -= dt;
      if (ep.reloadTimer <= 0) {
        ep.isReloading = false;
        const item = ep.slots[ep.activeSlot];
        if (item) {
          const res = reloadWeaponItem(item, ep.ammo);
          ep.slots[ep.activeSlot] = res.item;
          ep.ammo = res.ammo;
        }
      }
      return;
    }

    if (ep.isUsingConsumable) {
      ep.consumableTimer -= dt;
      if (Math.hypot(ep.vx, ep.vz) > 2.0) ep.isUsingConsumable = false;
      else if (ep.consumableTimer <= 0) {
        ep.isUsingConsumable = false;
        const item = ep.slots[ep.activeSlot];
        if (item && item.kind === 'consumable') {
          const res = applyConsumable(ep.health, ep.shield, item.id as ConsumableId);
          ep.health = res.health;
          ep.shield = res.shield;
          item.count -= 1;
          if (item.count <= 0) {
            ep.slots[ep.activeSlot] = null;
            this.refreshExtraPlayerHeldWeaponMesh(ep);
          }
          this.audio.playPickup();
        }
      }
      return;
    }

    const activeItem = ep.slots[ep.activeSlot];
    if (!activeItem) return;
    if (activeItem.kind === 'consumable') {
      if (fireJust && canUseConsumable(ep.health, ep.shield, activeItem.id as ConsumableId)) {
        const def = CONSUMABLE_DEFS[activeItem.id as ConsumableId];
        ep.isUsingConsumable = true;
        ep.consumableTotal = def.useTime;
        ep.consumableTimer = def.useTime;
      }
      return;
    }

    const def = WEAPON_DEFS[activeItem.id as WeaponId];
    const wantsFire = def.auto ? fireHeld : fireJust;
    if (wantsFire && ep.fireCooldown <= 0) {
      if (def.id === 'pickaxe') {
        ep.fireCooldown = 1 / def.fireRate;
        for (const h of this.builtWorld.harvestables) {
          if (h.destroyed) continue;
          if (Math.hypot(h.x - ep.x, h.z - ep.z) < WEAPON_DEFS.pickaxe.range + h.radius) {
            h.hp = Math.max(0, h.hp - 50);
            h.shakeTimer = 0.22;
            ep.materials[h.materialType] += h.yieldPerHit;
            this.audio.playHarvestHit(false);
            this.spawnParticles(h.x, h.y + 1.2, h.z, 0xd97706, 6);
            if (h.hp <= 0) {
              h.destroyed = true;
              h.mesh.visible = false;
              if (h.colliderId) this.removeColliderById(h.colliderId);
            }
            break;
          }
        }
      } else if (activeItem.ammoInMag > 0) {
        ep.fireCooldown = 1 / def.fireRate;
        activeItem.ammoInMag -= 1;
        ep.shootTimer = 0.16;
        this.audio.playGunshot(def.id, 0.85);
        const kick = computeWeaponRecoilKick(def.id, gp.connected && gp.aimHeld);
        ep.recoilPitch = Math.max(-0.22, ep.recoilPitch + kick.pitchKick);
        ep.recoilYaw = THREE.MathUtils.clamp(ep.recoilYaw + kick.yawKick, -0.1, 0.1);
        ep.rig.handSocket.getWorldPosition(_v1);
        const camOrigin = _v2.copy(ep.cam.position);
        const camDir = _v3;
        ep.cam.getWorldDirection(camDir);
        const aimSpread = gp.connected && gp.aimHeld ? def.spread * def.adsSpreadMult : def.spread;
        for (let p = 0; p < def.pellets; p++) {
          const dx = camDir.x + (Math.random() - 0.5) * aimSpread;
          const dy = camDir.y + (Math.random() - 0.5) * aimSpread;
          const dz = camDir.z + (Math.random() - 0.5) * aimSpread;
          const rayDir = new THREE.Vector3(dx, dy, dz).normalize();
          this.performHitscanShot(`player${ep.slotNum}`, def.id, activeItem.rarity, camOrigin, rayDir, def.range, _v1);
        }
        if (activeItem.ammoInMag === 0) {
          this.tryStartExtraPlayerReload(ep);
        }
      } else {
        this.tryStartExtraPlayerReload(ep);
      }
    }
  }

  private updateExtraPlayerCamera(ep: (typeof this.extraPlayers)[number], dt: number): void {
    const isSkydivingNow = ep.dropping && !ep.isGliding;
    const isScoped = this.isExtraPlayerScopedNow(ep);
    const targetFov = isScoped ? 26 : isSkydivingNow ? 78 : ep.isGliding ? 74 : 68;
    ep.currentFov = THREE.MathUtils.lerp(ep.currentFov, targetFov, 1 - Math.exp(-12 * dt));
    if (Math.abs(ep.cam.fov - ep.currentFov) > 0.05) {
      ep.cam.fov = ep.currentFov;
      ep.cam.updateProjectionMatrix();
    }
    if (isScoped) ep.rig.root.visible = false;
    else if (ep.alive && !this.eliminationDrones.some((d) => d.targetRig === ep.rig)) ep.rig.root.visible = true;

    const desiredDist = isScoped ? -0.45 : isSkydivingNow ? 5.6 : ep.isGliding ? 5.2 : 3.75;
    const eyeH = ep.crouchToggled ? 1.15 : isScoped ? 1.66 : 1.56;
    const shoulder = isScoped ? 0 : 0.48;
    const viewYaw = ep.yaw + ep.recoilYaw;
    const viewPitch = THREE.MathUtils.clamp(ep.pitch + ep.recoilPitch, -0.95, 1.05);
    const anchorX = ep.x + Math.cos(viewYaw) * shoulder;
    const anchorY = ep.y + eyeH;
    const anchorZ = ep.z - Math.sin(viewYaw) * shoulder;
    const backX = Math.sin(viewYaw) * Math.cos(viewPitch);
    const backY = Math.sin(viewPitch);
    const backZ = Math.cos(viewYaw) * Math.cos(viewPitch);
    let safeDist = desiredDist;
    const camAnchor = new THREE.Vector3(anchorX, anchorY, anchorZ);
    const camBackDir = new THREE.Vector3(backX, backY, backZ).normalize();
    if (!isScoped) {
      for (const col of this.builtWorld.colliders) {
        if (col.isRamp) continue;
        const t = this.rayIntersectBox(camAnchor, camBackDir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
        if (t !== null && t > 0.15 && t < safeDist) safeDist = Math.max(0.45, t - 0.25);
      }
    }
    ep.cameraDist = isScoped ? safeDist : THREE.MathUtils.lerp(ep.cameraDist, safeDist, 1 - Math.exp(-16 * dt));
    let camX = anchorX + camBackDir.x * ep.cameraDist;
    let camY = anchorY + camBackDir.y * ep.cameraDist;
    let camZ = anchorZ + camBackDir.z * ep.cameraDist;
    const minCamY = this.terrainHeightAt(camX, camZ) + 0.4;
    if (camY < minCamY) camY = minCamY;
    ep.cam.position.set(camX, camY, camZ);
    ep.cam.lookAt(anchorX - camBackDir.x * 16, anchorY - camBackDir.y * 16, anchorZ - camBackDir.z * 16);
  }

  private placeStructure(
    place: ReturnType<typeof snapToBuildGrid>,
    mat: MaterialType = this.selectedMaterial,
    actorId: 'player' | 'player2' | 'player3' | 'player4' | 'remote' | 'bot' = 'player',
    isRemote = false,
    editState: BuildEditState = 'solid'
  ): void {
    if (isRemote && this.placedStructures.some((s) => s.key === place.key)) return;
    if (!isRemote) {
      if (actorId === 'player' || actorId === 'player2' || actorId === 'player3' || actorId === 'player4') {
        this.structuresBuilt += 1;
      }
      const extraEp = actorId === 'player3' || actorId === 'player4' ? this.extraPlayers.find((p) => `player${p.slotNum}` === actorId) : undefined;
      if (this.activeGameMode !== 'arena_1v1') {
        if (actorId === 'player2') {
          this.p2Materials[mat] -= BUILD_COST;
        } else if (extraEp) {
          extraEp.materials[mat] -= BUILD_COST;
        } else if (actorId === 'player') {
          this.materials[mat] -= BUILD_COST;
        }
      } else if (actorId === 'player2') {
        this.p2Materials[mat] = 999;
      } else if (extraEp) {
        extraEp.materials[mat] = 999;
      } else if (actorId === 'player') {
        this.materials[mat] = 999;
      }
      if (actorId === 'player' && netClient.getSnapshot().currentRoom) {
        netClient.sendBuild(place, mat, editState);
      }
    }
    const maxHp = MATERIAL_MAX_HP[mat];
    const id = `struct_${++this.structureSeq}`;
    const structGroup = new THREE.Group();
    structGroup.scale.set(0.92, 0.18, 0.92);
    this.worldScene.add(structGroup);

    const st: PlacedStructure = {
      id,
      key: place.key,
      piece: place.piece,
      material: mat,
      editState,
      rotY: place.rotY,
      hp: maxHp,
      maxHp,
      mesh: structGroup,
      colliderIds: [],
      x: place.x,
      y: place.y,
      z: place.z,
      age: 0,
    };
    this.buildStructurePieceVisualsAndColliders(st);
    this.placedStructures.push(st);
    this.audio.playBuildPlace();
    this.spawnBuildParticles(place, mat);
  }

  private buildStructurePieceVisualsAndColliders(st: PlacedStructure): void {
    for (const cid of st.colliderIds) {
      this.removeColliderById(cid);
    }
    st.colliderIds = [];
    while (st.mesh.children.length > 0) {
      st.mesh.remove(st.mesh.children[0]);
    }
    st.mesh.position.set(st.x, st.y, st.z);
    st.mesh.rotation.y = st.rotY;

    const m = this.buildMaterials[st.material];
    const cos = Math.cos(st.rotY);
    const sin = Math.sin(st.rotY);

    const pushLocalBoxPart = (lx0: number, lx1: number, ly0: number, ly1: number, lz0: number, lz1: number) => {
      const bw = Math.abs(lx1 - lx0);
      const bh = Math.abs(ly1 - ly0);
      const bd = Math.abs(lz1 - lz0);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
      mesh.position.set((lx0 + lx1) * 0.5, (ly0 + ly1) * 0.5, (lz0 + lz1) * 0.5);
      st.mesh.add(mesh);

      const corners: [number, number][] = [
        [lx0, lz0],
        [lx1, lz0],
        [lx0, lz1],
        [lx1, lz1],
      ];
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [cx, cz] of corners) {
        const wx = st.x + cx * cos + cz * sin;
        const wz = st.z - cx * sin + cz * cos;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }
      const cid = `bcol_${st.id}_${st.colliderIds.length}`;
      st.colliderIds.push(cid);
      this.builtWorld.colliders.push({
        id: cid,
        minX,
        maxX,
        minY: st.y + ly0,
        maxY: st.y + ly1,
        minZ,
        maxZ,
        isBuildingStructure: true,
        buildId: st.id,
      });
    };

    const G = BUILD_GRID_SIZE;
    const H = BUILD_WALL_HEIGHT;
    const halfG = G * 0.5;

    if (st.piece === 'wall') {
      if (st.editState === 'door') {
        pushLocalBoxPart(-halfG, -0.68, 0, H, -0.14, 0.14);
        pushLocalBoxPart(0.68, halfG, 0, H, -0.14, 0.14);
        pushLocalBoxPart(-0.68, 0.68, 2.25, H, -0.14, 0.14);
      } else if (st.editState === 'window') {
        pushLocalBoxPart(-halfG, halfG, 0, 1.05, -0.14, 0.14);
        pushLocalBoxPart(-halfG, halfG, 2.2, H, -0.14, 0.14);
        pushLocalBoxPart(-halfG, -0.72, 1.05, 2.2, -0.14, 0.14);
        pushLocalBoxPart(0.72, halfG, 1.05, 2.2, -0.14, 0.14);
      } else if (st.editState === 'arch') {
        pushLocalBoxPart(-halfG, -1.15, 0, H, -0.14, 0.14);
        pushLocalBoxPart(1.15, halfG, 0, H, -0.14, 0.14);
        pushLocalBoxPart(-1.15, 1.15, 2.35, H, -0.14, 0.14);
      } else {
        pushLocalBoxPart(-halfG, halfG, 0, H, -0.14, 0.14);
      }
    } else if (st.piece === 'floor') {
      if (st.editState === 'half') {
        pushLocalBoxPart(-halfG, halfG, 0, 0.25, -halfG, 0);
      } else if (st.editState === 'quarter') {
        pushLocalBoxPart(0, halfG, 0, 0.25, -halfG, 0);
      } else {
        pushLocalBoxPart(-halfG, halfG, 0, 0.25, -halfG, halfG);
      }
    } else if (st.piece === 'ramp') {
      const len = Math.hypot(G, H);
      const isHalf = st.editState === 'half';
      const isFlipped = st.editState === 'flipped';
      const rampW = isHalf ? G * 0.5 : G;
      const lxOffset = isHalf ? -G * 0.25 : 0;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.25, len), m);
      mesh.position.set(lxOffset, H * 0.5, 0);
      mesh.rotation.x = (isFlipped ? -1 : 1) * Math.atan2(H, G);
      st.mesh.add(mesh);

      const effRot = isFlipped ? st.rotY + Math.PI : st.rotY;
      const dirX = -Math.sin(effRot);
      const dirZ = -Math.cos(effRot);
      const rampDir: WorldCollider['rampDir'] =
        Math.abs(dirX) > Math.abs(dirZ) ? (dirX > 0 ? 'px' : 'nx') : dirZ > 0 ? 'pz' : 'nz';

      const lx0 = isHalf ? -halfG : -halfG;
      const lx1 = isHalf ? 0 : halfG;
      const corners: [number, number][] = [
        [lx0, -halfG],
        [lx1, -halfG],
        [lx0, halfG],
        [lx1, halfG],
      ];
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [cx, cz] of corners) {
        const wx = st.x + cx * cos + cz * sin;
        const wz = st.z - cx * sin + cz * cos;
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
      }
      const cid = `bcol_${st.id}_0`;
      st.colliderIds.push(cid);
      this.builtWorld.colliders.push({
        id: cid,
        minX,
        maxX,
        minY: st.y,
        maxY: st.y + H,
        minZ,
        maxZ,
        isRamp: true,
        rampDir,
        rampLowY: st.y,
        rampHighY: st.y + H,
        isBuildingStructure: true,
        buildId: st.id,
      });
    } else {
      if (st.editState === 'half') {
        pushLocalBoxPart(-halfG, halfG, 0, 1.1, -halfG, 0);
      } else if (st.editState === 'quarter') {
        pushLocalBoxPart(0, halfG, 0, 1.1, -halfG, 0);
      } else {
        const mesh = new THREE.Mesh(new THREE.ConeGeometry(G * 0.72, 1.8, 4), m);
        mesh.rotation.y = Math.PI / 4;
        mesh.position.y = 0.9;
        st.mesh.add(mesh);
        const cid = `bcol_${st.id}_0`;
        st.colliderIds.push(cid);
        this.builtWorld.colliders.push({
          id: cid,
          minX: st.x - halfG,
          maxX: st.x + halfG,
          minY: st.y,
          maxY: st.y + 1.6,
          minZ: st.z - halfG,
          maxZ: st.z + halfG,
          isBuildingStructure: true,
          buildId: st.id,
        });
      }
    }

    st.mesh.traverse((obj) => {
      obj.userData.buildId = st.id;
    });
  }

  private raycastPlacedStructure(cam: THREE.PerspectiveCamera, maxDist = 9): PlacedStructure | null {
    if (this.placedStructures.length === 0) return null;
    this.wallNdc.set(0, 0);
    this.wallRaycaster.setFromCamera(this.wallNdc, cam);
    this.wallRaycaster.far = maxDist;
    const meshes = this.placedStructures.map((s) => s.mesh);
    const hits = this.wallRaycaster.intersectObjects(meshes, true);
    if (hits.length === 0) return null;
    const buildId = hits[0].object.userData.buildId as string | undefined;
    if (!buildId) return null;
    return this.placedStructures.find((s) => s.id === buildId) ?? null;
  }

  public tryEditStructureAtCrosshair(): boolean {
    if (this.screen !== 'playing' || !this.pAlive) return false;
    const st = this.raycastPlacedStructure(this.worldCam, 9);
    if (!st) return false;
    st.editState = cycleBuildEditState(st.piece, st.editState);
    this.buildStructurePieceVisualsAndColliders(st);
    this.audio.playBuildEdit();
    this.spawnParticles(st.x, st.y + 1.4, st.z, 0x38e4ff, 8);
    if (netClient.getSnapshot().currentRoom) {
      netClient.sendBuildEdit(st.key, st.editState);
    }
    this.emitHudNow();
    return true;
  }

  private applyRemoteBuildEdit(key: string, editState: BuildEditState): void {
    const st = this.placedStructures.find((s) => s.key === key);
    if (!st) return;
    st.editState = editState;
    this.buildStructurePieceVisualsAndColliders(st);
    this.spawnParticles(st.x, st.y + 1.4, st.z, 0x38e4ff, 6);
  }

  private applyRemoteBuildDestroy(key: string): void {
    const idx = this.placedStructures.findIndex((s) => s.key === key);
    if (idx === -1) return;
    const st = this.placedStructures[idx];
    this.worldScene.remove(st.mesh);
    for (const cid of st.colliderIds) this.removeColliderById(cid);
    this.placedStructures.splice(idx, 1);
    const debrisColor = st.material === 'metal' ? 0x94a3b8 : st.material === 'stone' ? 0x9ca3af : 0xb45309;
    this.spawnParticles(st.x, st.y + 1.2, st.z, debrisColor, 14);
  }

  private applyRemoteBuildsSnapshot(builds: SyncedBuildRecord[]): void {
    for (const b of builds) {
      if (!this.placedStructures.some((s) => s.key === b.key)) {
        this.placeStructure(b.place, b.material, 'remote', true, b.editState || 'solid');
      }
    }
  }

  public resetArenaBuilds(fromRemote = false): void {
    if (this.activeGameMode !== 'arena_1v1') return;
    for (const s of this.placedStructures) {
      this.worldScene.remove(s.mesh);
      for (const cid of s.colliderIds) this.removeColliderById(cid);
    }
    this.placedStructures = [];
    this.spawnParticles(0, 2.0, 0, 0x38e4ff, 18);
    if (this.arena) {
      const rb = this.arena.resetButtonPos;
      this.spawnParticles(rb.x, rb.y + 0.3, rb.z, 0x38e4ff, 12);
    }
    this.audio.playMenuClick();
    this.showEventBanner('1V1 BUILDS RESET!');
    if (!fromRemote && netClient.getSnapshot().currentRoom) {
      netClient.sendResetBuilds();
    }
    this.emitHudNow();
  }

  private spawnBuildParticles(place: ReturnType<typeof snapToBuildGrid>, mat: MaterialType): void {
    const primary = mat === 'metal' ? 0x94a3b8 : mat === 'stone' ? 0x9ca3af : 0xc27d38;
    const secondary = mat === 'metal' ? 0xe2e8f0 : mat === 'stone' ? 0xd6d3d1 : 0xf59e0b;
    const centerY = place.piece === 'floor' ? place.y + 0.25 : place.y + 1.5;
    for (let i = 0; i < 24; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      const spreadX = (Math.random() - 0.5) * BUILD_GRID_SIZE * 0.9;
      const spreadZ = (Math.random() - 0.5) * BUILD_GRID_SIZE * 0.9;
      const spreadY = (Math.random() - 0.4) * (place.piece === 'floor' ? 0.5 : 2.2);
      slot.active = true;
      slot.x = place.x + spreadX;
      slot.y = centerY + spreadY;
      slot.z = place.z + spreadZ;
      slot.vx = (Math.random() - 0.5) * 4.5;
      slot.vy = 1.6 + Math.random() * 4.2;
      slot.vz = (Math.random() - 0.5) * 4.5;
      slot.gravity = 11.5;
      slot.age = 0;
      slot.life = 0.34 + Math.random() * 0.28;
      slot.color.setHex(i % 4 === 0 ? 0x38e4ff : i % 2 === 0 ? primary : secondary);
      slot.scale = i % 4 === 0 ? 0.85 : 1.05 + Math.random() * 0.8;
    }
  }

  private damageStructure(st: PlacedStructure, amount: number): void {
    st.hp -= amount;
    if (st.hp <= 0) {
      this.worldScene.remove(st.mesh);
      for (const cid of st.colliderIds) {
        this.removeColliderById(cid);
      }
      const idx = this.placedStructures.indexOf(st);
      if (idx !== -1) this.placedStructures.splice(idx, 1);
      const debrisColor = st.material === 'metal' ? 0x94a3b8 : st.material === 'stone' ? 0x9ca3af : 0xb45309;
      this.spawnParticles(st.x, st.y + 1.2, st.z, debrisColor, 18);
      if (netClient.getSnapshot().currentRoom) {
        netClient.sendBuildDestroy(st.key);
      }
    }
  }

  private showEventBanner(text: string): void {
    this.eventBannerText = text;
    this.eventBannerTimer = 3.2;
  }

  private updateLaunchPads(dt: number): void {
    for (const lp of this.launchPads) {
      if (lp.cooldown > 0) lp.cooldown -= dt;
      if (lp.bounceAnim > 0) lp.bounceAnim = Math.max(0, lp.bounceAnim - dt);

      const core = lp.group.getObjectByName('padCore');
      const arrows = lp.group.getObjectByName('padArrows');
      const ringA = lp.group.getObjectByName('padRingA');
      const ringB = lp.group.getObjectByName('padRingB');

      // Snappy spring-pop pulse on launch + subtle idle shimmer
      if (core) {
        const pop = lp.bounceAnim > 0 ? 1 + Math.sin(lp.bounceAnim * 24) * 0.25 : 1 + Math.sin(this.elapsed * 4) * 0.03;
        core.scale.set(1, pop, 1);
      }
      if (arrows) {
        arrows.rotation.y += dt * 1.4;
        arrows.position.y = Math.sin(this.elapsed * 4.5) * 0.16;
      }
      if (ringA) {
        const p = (this.elapsed * 0.85) % 1;
        ringA.position.y = 0.4 + p * 1.9;
        ringA.scale.set(1 + p * 0.18, 1 - p * 0.45, 1 + p * 0.18);
      }
      if (ringB) {
        const p = ((this.elapsed * 0.85) + 0.5) % 1;
        ringB.position.y = 0.4 + p * 1.9;
        ringB.scale.set(1 + p * 0.18, 1 - p * 0.45, 1 + p * 0.18);
      }

      if (
        this.pAlive &&
        this.screen === 'playing' &&
        lp.cooldown <= 0 &&
        Math.hypot(lp.x - this.px, lp.z - this.pz) < LAUNCH_PAD_TRIGGER_RADIUS &&
        Math.abs(lp.y - this.py) < 1.5
      ) {
        this.stopEmote();
        lp.cooldown = 1.6;
        lp.bounceAnim = 0.45;
        const activeVeh = this.activeVehicleId ? this.vehicles.find((veh) => veh.id === this.activeVehicleId) : null;
        if (activeVeh) {
          // Launch the vehicle cleanly without switching to glider/dropping mode (zero glitch!)
          activeVeh.y += 1.4;
          activeVeh.vy = LAUNCH_PAD_VELOCITY * 0.92;
          activeVeh.grounded = false;
          this.py = activeVeh.y;
          this.pvy = activeVeh.vy;
          this.pGrounded = false;
          this.pFallImmune = true;
          if (this.p2RidingVehicleId === activeVeh.id) {
            this.p2y += 1.4;
            this.p2vy = activeVeh.vy;
            this.p2FallImmune = true;
          }
          this.cameraTrauma = Math.min(0.7, this.cameraTrauma + 0.28);
          this.audio.playLaunchPad();
          this.spawnParticles(lp.x, lp.y + 0.6, lp.z, 0x38e4ff, 22);
          this.spawnParticles(lp.x, lp.y + 1.0, lp.z, 0xfde047, 12);
          this.showEventBanner('VEHICLE MEGA BOUNCE!');
        } else {
          this.py += 1.4;
          this.pvy = LAUNCH_PAD_VELOCITY;
          this.pGrounded = false;
          this.pFallImmune = true;
          if (this.activeGameMode !== 'arena_1v1') {
            this.isGliding = true;
            this.skydiveElapsed = GLIDER_MIN_SKYDIVE_TIME;
            this.screen = 'dropping';
            this.playerRig.glider.visible = true;
          }
          this.cameraTrauma = Math.min(0.65, this.cameraTrauma + 0.24);
          this.audio.playLaunchPad();
          this.spawnParticles(lp.x, lp.y + 0.6, lp.z, 0x38e4ff, 18);
          this.spawnParticles(lp.x, lp.y + 0.9, lp.z, 0xffffff, 10);
          this.showEventBanner(this.activeGameMode === 'arena_1v1' ? 'SUPER BOUNCE!' : 'SUPER LAUNCH!');
        }
      }

      if (
        this.twoPlayerMode &&
        this.p2Alive &&
        !this.p2OnBus &&
        !this.p2Dropping &&
        !this.p2RidingVehicleId &&
        lp.cooldown <= 0 &&
        Math.hypot(lp.x - this.p2x, lp.z - this.p2z) < LAUNCH_PAD_TRIGGER_RADIUS &&
        Math.abs(lp.y - this.p2y) < 1.5
      ) {
        lp.cooldown = 1.6;
        lp.bounceAnim = 0.45;
        this.p2y += 1.4;
        this.p2vy = LAUNCH_PAD_VELOCITY;
        this.p2Grounded = false;
        this.p2FallImmune = true;
        if (this.activeGameMode !== 'arena_1v1') {
          this.p2Dropping = true;
          this.p2IsGliding = true;
          this.p2SkydiveElapsed = GLIDER_MIN_SKYDIVE_TIME;
          this.p2Rig.glider.visible = true;
        }
        this.audio.playLaunchPad();
        this.spawnParticles(lp.x, lp.y + 0.6, lp.z, 0x38e4ff, 18);
      }
    }
  }

  private openLlama(ll: LlamaEntity): void {
    if (ll.opened) return;
    ll.opened = true;
    this.worldScene.remove(ll.group);
    this.audio.playChestOpen();
    this.materials.wood += 150;
    this.materials.stone += 150;
    this.materials.metal += 150;
    this.ammo.light += 45;
    this.ammo.medium += 45;
    this.ammo.shells += 16;
    this.ammo.heavy += 8;
    this.ammo.rockets += 2;
    this.spawnPickup(ll.x - 0.8, ll.y, ll.z + 0.6, 'consumable', {
      uid: `llama_chug_${++this.pickupSeq}`,
      kind: 'consumable',
      id: 'chug_jug',
      rarity: 'legendary',
      ammoInMag: 0,
      count: 1,
    });
    this.spawnPickup(ll.x + 0.8, ll.y, ll.z + 0.6, 'consumable', {
      uid: `llama_mini_${++this.pickupSeq}`,
      kind: 'consumable',
      id: 'small_shield',
      rarity: 'uncommon',
      ammoInMag: 0,
      count: 3,
    });
    this.spawnParticles(ll.x, ll.y + 1.0, ll.z, 0xd946ef, 22);
    this.spawnParticles(ll.x, ll.y + 1.2, ll.z, 0x38bdf8, 14);
    this.showEventBanner('LOOT LLAMA OPENED! +150 ALL MATS');
  }

  private tryInteract(): void {
    // 0a. Exit active vehicle cleanly on [E]
    if (this.activeVehicleId) {
      const v = this.vehicles.find((veh) => veh.id === this.activeVehicleId);
      this.activeVehicleId = null;
      if (v) {
        const sideOffset = v.kind === 'pickup' ? 2.4 : 1.55;
        const exitX = v.x + Math.cos(v.yaw) * sideOffset;
        const exitZ = v.z - Math.sin(v.yaw) * sideOffset;
        this.px = THREE.MathUtils.clamp(exitX, -ISLAND_HALF_SIZE + 4, ISLAND_HALF_SIZE - 4);
        this.pz = THREE.MathUtils.clamp(exitZ, -ISLAND_HALF_SIZE + 4, ISLAND_HALF_SIZE - 4);
        this.py = Math.max(v.y, groundHeightAt(this.px, this.pz, this.activeMapId));
        this.pvx = 0;
        this.pvy = 0;
        this.pvz = 0;
        this.pGrounded = true;
        v.boosting = false;
      }
      this.playerRig.root.visible = true;
      this.playerRig.heldWeaponGroup.visible = true;
      this.playerRig.shadowDisc.visible = true;
      this.playerRig.root.rotation.set(0, this.pYaw + Math.PI, 0);
      return;
    }

    // 0. Check 1v1 Arena Weapon Wall & Reset Builds button under crosshair or proximity
    if (this.activeGameMode === 'arena_1v1') {
      const wallHit = this.raycastArenaWeaponWall(this.worldCam, 0, 0);
      if (wallHit) {
        this.grantWallEntryToP1(wallHit.entry, wallHit.point);
        return;
      }
      if (this.arena) {
        const rb = this.arena.resetButtonPos;
        const dReset = Math.hypot(this.px - rb.x, this.pz - rb.z);
        const dir = _v1;
        this.worldCam.getWorldDirection(dir);
        const aimReset = this.rayIntersectBox(this.worldCam.position, dir, rb.x - 0.95, rb.x + 0.95, rb.y - 0.45, rb.y + 0.45, rb.z - 0.55, rb.z + 0.55);
        if (dReset < 3.2 || (aimReset !== null && aimReset < 8)) {
          this.resetArenaBuilds();
          return;
        }
      }
    }
    // 1. Check nearby closed Chest — requires holding [E] for 1.5s (handled in updateChests)
    for (const c of this.chests) {
      if (c.opened) continue;
      if (Math.hypot(c.x - this.px, c.z - this.pz) < 3.4 && Math.abs(c.y - this.py) < 2.6) {
        this.chestHoldTargetId = c.id;
        return;
      }
    }

    // 2. Check nearby Loot Llama
    for (const ll of this.llamas) {
      if (!ll.opened && Math.hypot(ll.x - this.px, ll.z - this.pz) < 3.6 && Math.abs(ll.y - this.py) < 2.6) {
        this.chestsOpened += 1;
        this.openLlama(ll);
        return;
      }
    }

    // 2.5. Enter nearby drivable vehicle (cannot steal one P2 is driving)
    for (const v of this.vehicles) {
      if (this.p2ActiveVehicleId === v.id) continue;
      const enterR = v.kind === 'pickup' ? 4.4 : 3.6;
      if (Math.hypot(v.x - this.px, v.z - this.pz) < enterR && Math.abs(v.y - this.py) < 2.8) {
        this.activeVehicleId = v.id;
        this.p1RidingVehicleId = null;
        this.buildMode = false;
        this.stopEmote();
        this.pYaw = v.yaw + Math.PI;
        this.pPitch = 0.14;
        this.showEventBanner(`${VEHICLE_SPECS[v.kind].name.toUpperCase()} — [${formatKeyCodeLabel(this.keybind('interact'))}] EXIT`);
        return;
      }
    }

    // 3. Check nearby landed Supply Drop
    for (const sd of this.supplyDrops) {
      if (!sd.landed || sd.opened) continue;
      if (Math.hypot(sd.x - this.px, sd.z - this.pz) < 3.8) {
        sd.opened = true;
        this.chestsOpened += 1;
        this.worldScene.remove(sd.group);
        this.audio.playChestOpen();
        const sdLoot = rollSupplyDropWeaponLoot();
        this.spawnPickup(sd.x, sd.y, sd.z, 'weapon', {
          uid: `sd_${++this.pickupSeq}`,
          kind: 'weapon',
          id: sdLoot.id,
          rarity: sdLoot.rarity,
          ammoInMag: WEAPON_DEFS[sdLoot.id].magSize,
          count: 1,
        });
        this.spawnPickup(sd.x + 1.0, sd.y, sd.z, 'consumable', {
          uid: `sd_${++this.pickupSeq}`,
          kind: 'consumable',
          id: 'chug_jug',
          rarity: 'legendary',
          ammoInMag: 0,
          count: 1,
        });
        return;
      }
    }

    // 4. Check nearby Forageable Shield Mushroom or Apple
    for (const fg of this.forages) {
      if (fg.collected) continue;
      if (Math.hypot(fg.x - this.px, fg.z - this.pz) < 2.8 && Math.abs(fg.y - this.py) < 2.2) {
        if (fg.kind === 'mushroom' && this.pShield < this.pMaxShield) {
          this.pShield = Math.min(this.pMaxShield, this.pShield + 10);
          fg.collected = true;
          this.worldScene.remove(fg.group);
          this.audio.playPickup();
          this.spawnParticles(fg.x, fg.y + 0.3, fg.z, 0x38bdf8, 8);
          return;
        } else if (fg.kind === 'apple' && this.pHealth < this.pMaxHealth) {
          this.pHealth = Math.min(this.pMaxHealth, this.pHealth + 10);
          fg.collected = true;
          this.worldScene.remove(fg.group);
          this.audio.playPickup();
          this.spawnParticles(fg.x, fg.y + 0.3, fg.z, 0xef4444, 8);
          return;
        }
      }
    }

    // 5. Pick up closest floor loot item
    let closest: LootPickup | null = null;
    let bestD = 3.4;
    for (const p of this.pickups) {
      if (p.collected) continue;
      const d = Math.hypot(p.x - this.px, p.z - this.pz);
      if (d < bestD && Math.abs(p.y - this.py) < 2.6) {
        bestD = d;
        closest = p;
      }
    }
    if (closest) {
      this.collectPickup(closest);
    }
  }

  private checkAutoPickups(): void {
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (p.kind === 'ammo' || p.kind === 'material') {
        if (Math.hypot(p.x - this.px, p.z - this.pz) < 2.0 && Math.abs(p.y - this.py) < 2.2) {
          this.collectPickup(p);
        }
      }
    }
    // Auto-forage mushrooms/apples on walk-over when missing Shield/Health
    for (const fg of this.forages) {
      if (fg.collected) continue;
      if (Math.hypot(fg.x - this.px, fg.z - this.pz) < 1.35 && Math.abs(fg.y - this.py) < 1.8) {
        if (fg.kind === 'mushroom' && this.pShield < this.pMaxShield) {
          this.pShield = Math.min(this.pMaxShield, this.pShield + 10);
          fg.collected = true;
          this.worldScene.remove(fg.group);
          this.audio.playPickup();
          this.spawnParticles(fg.x, fg.y + 0.3, fg.z, 0x38bdf8, 8);
        } else if (fg.kind === 'apple' && this.pHealth < this.pMaxHealth) {
          this.pHealth = Math.min(this.pMaxHealth, this.pHealth + 10);
          fg.collected = true;
          this.worldScene.remove(fg.group);
          this.audio.playPickup();
          this.spawnParticles(fg.x, fg.y + 0.3, fg.z, 0xef4444, 8);
        }
      }
    }
  }

  private collectPickup(p: LootPickup): void {
    if (p.collected) return;
    if (p.kind === 'ammo' && p.ammoType && p.ammoAmount) {
      this.ammo[p.ammoType] += p.ammoAmount;
    } else if (p.kind === 'material' && p.materialType && p.materialAmount) {
      this.materials[p.materialType] += p.materialAmount;
    } else if (p.item) {
      const res = addItemToInventory(this.slots, p.item, this.activeSlot);
      this.slots = res.slots;
      if (this.activeSlot === 0) this.activeSlot = res.placedSlot;
      if (res.replaced) {
        this.spawnPickup(this.px, this.py, this.pz, res.replaced.kind, res.replaced);
      }
      if (p.item.kind === 'weapon') {
        const def = WEAPON_DEFS[p.item.id as WeaponId];
        if (def.ammoType !== 'none') {
          this.ammo[def.ammoType] += def.magSize;
        }
      }
      this.refreshHeldWeaponMesh();
    }

    p.collected = true;
    this.worldScene.remove(p.mesh);
    this.audio.playPickup();
  }

  private spawnChestLoot(x: number, y: number, z: number): void {
    const chestLoot = rollChestWeaponLoot();
    const wid = chestLoot.id;
    const rar = chestLoot.rarity;
    this.spawnPickup(x - 0.9, y, z + 0.9, 'weapon', {
      uid: `cw_${++this.pickupSeq}`,
      kind: 'weapon',
      id: wid,
      rarity: rar,
      ammoInMag: WEAPON_DEFS[wid].magSize,
      count: 1,
    });

    const cons: ConsumableId[] = ['small_shield', 'big_shield', 'medkit', 'slurp_juice', 'flopper', 'chug_jug'];
    const cid = Math.random() < 0.08 ? 'chug_jug' : cons[Math.floor(Math.random() * 5)];
    this.spawnPickup(x + 0.8, y, z + 0.8, 'consumable', {
      uid: `cc_${++this.pickupSeq}`,
      kind: 'consumable',
      id: cid,
      rarity: cid === 'chug_jug' ? 'legendary' : cid === 'slurp_juice' ? 'epic' : cid === 'small_shield' ? 'uncommon' : 'rare',
      ammoInMag: 0,
      count: cid === 'small_shield' ? 2 : 1,
    });

    const mats: MaterialType[] = ['wood', 'stone', 'metal'];
    const matType = mats[Math.floor(Math.random() * mats.length)];
    this.spawnPickup(x, y, z + 1.2, 'material', undefined, {
      materialType: matType,
      materialAmount: 30,
    });
  }

  private spawnSupplyDrop(): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * Math.max(10, this.storm.targetRadius * 0.7);
    const sx = this.storm.targetX + Math.cos(ang) * dist;
    const sz = this.storm.targetZ + Math.sin(ang) * dist;
    const targetY = Math.max(WATER_LEVEL + 0.2, groundHeightAt(sx, sz, this.activeMapId));
    const group = createSupplyDropModel();
    group.position.set(sx, 75, sz);
    this.worldScene.add(group);
    this.supplyDrops.push({
      id: `drop_${Date.now()}`,
      group,
      x: sx,
      y: 75,
      z: sz,
      targetY,
      landed: false,
      opened: false,
    });
  }

  private updateSupplyDrops(dt: number): void {
    for (const sd of this.supplyDrops) {
      if (sd.landed || sd.opened) continue;
      sd.y -= 5.2 * dt;
      if (sd.y <= sd.targetY) {
        sd.y = sd.targetY;
        sd.landed = true;
      }
      sd.group.position.y = sd.y;
    }
  }

  private updateChests(dt: number): void {
    // P1 hold-to-open chest logic (1.5 seconds holding interact keybind or Controller X)
    const p1InteractHeld =
      this.keys.has(this.keybind('interact')) ||
      (this.p1GamepadSnap.connected && this.p1GamepadSnap.interactHeld) ||
      this.touchInput.interactHeld;
    if (this.screen === 'playing' && this.pAlive && !this.p1Downed && p1InteractHeld) {
      const target = this.chests.find(
        (c) => !c.opened && Math.hypot(c.x - this.px, c.z - this.pz) < 3.4 && Math.abs(c.y - this.py) < 2.6
      );
      if (target) {
        if (this.chestHoldTargetId !== target.id) {
          this.chestHoldTargetId = target.id;
          this.chestHoldProgress = 0;
        }
        this.chestHoldProgress = Math.min(CHEST_HOLD_DURATION, this.chestHoldProgress + dt);
        if (this.chestHoldProgress >= CHEST_HOLD_DURATION) {
          target.opened = true;
          this.chestsOpened += 1;
          this.audio.playChestOpen();
          this.spawnChestLoot(target.x, target.y, target.z);
          this.spawnParticles(target.x, target.y + 0.8, target.z, 0xfacc15, 16);
          this.chestHoldTargetId = null;
          this.chestHoldProgress = 0;
        }
      } else {
        this.chestHoldTargetId = null;
        this.chestHoldProgress = 0;
      }
    } else {
      this.chestHoldTargetId = null;
      this.chestHoldProgress = 0;
    }

    // P2 hold-to-open chest logic (1.5 seconds holding Period or Gamepad X)
    if (
      this.screen === 'playing' &&
      this.twoPlayerMode &&
      this.p2Alive &&
      !this.p2Downed &&
      (this.keys.has('Period') || this.p2GamepadSnap.interactHeld)
    ) {
      const target2 = this.chests.find(
        (c) => !c.opened && Math.hypot(c.x - this.p2x, c.z - this.p2z) < 3.4 && Math.abs(c.y - this.p2y) < 2.6
      );
      if (target2) {
        if (this.p2ChestHoldTargetId !== target2.id) {
          this.p2ChestHoldTargetId = target2.id;
          this.p2ChestHoldProgress = 0;
        }
        this.p2ChestHoldProgress = Math.min(CHEST_HOLD_DURATION, this.p2ChestHoldProgress + dt);
        if (this.p2ChestHoldProgress >= CHEST_HOLD_DURATION) {
          target2.opened = true;
          this.audio.playChestOpen();
          this.spawnChestLoot(target2.x, target2.y, target2.z);
          this.spawnParticles(target2.x, target2.y + 0.8, target2.z, 0xfacc15, 16);
          this.p2ChestHoldTargetId = null;
          this.p2ChestHoldProgress = 0;
        }
      } else {
        this.p2ChestHoldTargetId = null;
        this.p2ChestHoldProgress = 0;
      }
    } else {
      this.p2ChestHoldTargetId = null;
      this.p2ChestHoldProgress = 0;
    }

    for (const c of this.chests) {
      if (c.opened && c.openAnim < 1) {
        c.openAnim = Math.min(1, c.openAnim + dt * 4);
        c.lid.rotation.x = -c.openAnim * 1.15;
      }
    }
  }

  private updatePickups(_dt: number): void {
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.mesh.position.y = p.y + Math.sin(this.elapsed * 3.0 + p.x) * 0.08;
    }
  }

  private updateHarvestableShakes(dt: number): void {
    for (const h of this.builtWorld.harvestables) {
      if (h.shakeTimer > 0) {
        h.shakeTimer -= dt;
        const s = 1 + Math.sin(this.elapsed * 55) * 0.05;
        h.mesh.scale.set(s, 1 / s, s);
        if (h.shakeTimer <= 0) h.mesh.scale.setScalar(1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      if (pr.gravity > 0) {
        pr.vy -= pr.gravity * dt;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);

      if (pr.kind === 'boogie') {
        pr.mesh.rotation.y += dt * 10;
        pr.mesh.rotation.x += dt * 6;
      } else if (pr.kind === 'rocket' && Math.random() < 0.65) {
        this.spawnParticles(pr.x, pr.y, pr.z, 0xfb923c, 1);
      }

      // Rocket Riding mount check for both P1 and P2 on flying rockets
      if (pr.kind === 'rocket') {
        if (
          this.pAlive &&
          !this.pRidingRocketId &&
          this.screen === 'playing' &&
          (pr.ownerId !== 'player' || pr.age > 0.22) &&
          checkRocketRideMount(this.px, this.py, this.pz, this.pvy, pr.x, pr.y, pr.z)
        ) {
          this.pRidingRocketId = pr.uid;
          this.pFallImmune = true;
        }
        if (
          this.twoPlayerMode &&
          this.p2Alive &&
          !this.p2RidingRocketId &&
          !this.p2Dropping &&
          (pr.ownerId !== 'player2' || pr.age > 0.22) &&
          checkRocketRideMount(this.p2x, this.p2y, this.p2z, this.p2vy, pr.x, pr.y, pr.z)
        ) {
          this.p2RidingRocketId = pr.uid;
          this.p2FallImmune = true;
        }
      }

      let hitSomething = (pr.kind !== 'rocket' && pr.age > 5.5) || pr.y <= this.terrainHeightAt(pr.x, pr.z);
      if (!hitSomething) {
        for (const bot of this.bots) {
          if (bot.alive && bot.state !== 'WAITING' && bot.id !== pr.ownerId && Math.hypot(bot.x - pr.x, bot.z - pr.z) < 1.1 && pr.y >= bot.y && pr.y <= bot.y + 1.9) {
            hitSomething = true;
            break;
          }
        }
      }
      if (!hitSomething && this.pAlive && this.pRidingRocketId !== pr.uid && (pr.ownerId !== 'player' || pr.age > 0.22)) {
        if (Math.hypot(this.px - pr.x, this.pz - pr.z) < 0.95 && pr.y >= this.py && pr.y <= this.py + 1.75) {
          hitSomething = true;
        }
      }
      if (!hitSomething && this.twoPlayerMode && this.p2Alive && this.p2RidingRocketId !== pr.uid && (pr.ownerId !== 'player2' || pr.age > 0.22)) {
        if (Math.hypot(this.p2x - pr.x, this.p2z - pr.z) < 0.95 && pr.y >= this.p2y && pr.y <= this.p2y + 1.75) {
          hitSomething = true;
        }
      }
      if (!hitSomething) {
        for (const col of this.builtWorld.colliders) {
          if (pr.x > col.minX && pr.x < col.maxX && pr.y > col.minY && pr.y < col.maxY && pr.z > col.minZ && pr.z < col.maxZ) {
            hitSomething = true;
            break;
          }
        }
      }

      let exploded = hitSomething;

      // Shockwave Grenade: 0.5s fuse/detonation delay with pulsing warning ring & beep!
      if (pr.kind === 'shockwave') {
        const floorY = this.terrainHeightAt(pr.x, pr.z);
        if (hitSomething && !pr.armed) {
          pr.armed = true;
          pr.fuseTimer = SHOCKWAVE_FUSE_DELAY;
          pr.lastBeepPhase = 0;
          if (pr.y < floorY + 0.2) pr.y = floorY + 0.2;
          pr.vx *= 0.22;
          pr.vz *= 0.22;
          pr.vy = Math.max(2.6, Math.abs(pr.vy) * 0.18);
          const warnMat = new THREE.MeshBasicMaterial({
            color: 0x00e5ff,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const warnRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 6, 22), warnMat);
          warnRing.rotation.x = Math.PI / 2;
          warnRing.position.set(pr.x, floorY + 0.18, pr.z);
          this.worldScene.add(warnRing);
          pr.ringMesh = warnRing;
          this.audio.playHitmarker(false);
          this.spawnParticles(pr.x, pr.y + 0.15, pr.z, 0x38e4ff, 10);
        }
        if (pr.armed) {
          pr.fuseTimer = (pr.fuseTimer ?? SHOCKWAVE_FUSE_DELAY) - dt;
          if (pr.y < floorY + 0.22) {
            pr.y = floorY + 0.22;
            pr.vy = Math.max(0, Math.abs(pr.vy) * 0.22);
            pr.vx *= 0.85;
            pr.vz *= 0.85;
          }
          const progress = 1 - Math.max(0, pr.fuseTimer) / SHOCKWAVE_FUSE_DELAY;
          const pulse = 1 + Math.sin(progress * Math.PI * 10) * 0.35;
          pr.mesh.scale.setScalar(pulse * 1.15);
          (pr.mesh.material as THREE.MeshBasicMaterial).color.setHex(
            Math.floor(progress * 8) % 2 === 0 ? 0xffffff : 0x00e5ff
          );
          if (pr.ringMesh) {
            pr.ringMesh.position.set(pr.x, floorY + 0.2, pr.z);
            pr.ringMesh.scale.setScalar(0.8 + progress * 2.2);
            (pr.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(progress * Math.PI * 10) * 0.35;
          }
          const beepPhase = Math.floor(progress * 3);
          if (beepPhase > (pr.lastBeepPhase ?? 0)) {
            pr.lastBeepPhase = beepPhase;
            this.audio.playHitmarker(beepPhase >= 2);
          }
          exploded = pr.fuseTimer <= 0;
        } else {
          exploded = false;
        }
      }

      if (exploded) {
        if (pr.ringMesh) {
          this.worldScene.remove(pr.ringMesh);
          pr.ringMesh.geometry.dispose();
          (pr.ringMesh.material as THREE.Material).dispose();
          pr.ringMesh = undefined;
        }
        if (this.pRidingRocketId === pr.uid) {
          this.pRidingRocketId = null;
          this.pvy = Math.max(this.pvy, 11);
        }
        if (this.p2RidingRocketId === pr.uid) {
          this.p2RidingRocketId = null;
          this.p2vy = Math.max(this.p2vy, 11);
        }
        this.detonateRocket(pr);
        this.worldScene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private detonateRocket(pr: ProjectileEntity): void {
    const distToPlayer = Math.hypot(this.px - pr.x, this.pz - pr.z);

    if (pr.kind === 'boogie') {
      this.audio.playBoogieBurst();
      this.spawnShockwaveRing(pr.x, pr.y, pr.z, 0xd946ef, pr.splashRadius * 1.15);
      this.spawnParticles(pr.x, pr.y + 0.5, pr.z, 0xd946ef, 22);
      this.spawnParticles(pr.x, pr.y + 0.7, pr.z, 0x38e4ff, 16);
      this.spawnParticles(pr.x, pr.y + 0.8, pr.z, 0xfacc15, 14);
      let hitAnyBot = false;
      for (const bot of this.bots) {
        if (!bot.alive || bot.state === 'WAITING') continue;
        if (Math.hypot(bot.x - pr.x, bot.z - pr.z) <= pr.splashRadius) {
          bot.boogieTimer = 4.5;
          bot.reloadTimer = 0;
          hitAnyBot = true;
        }
      }
      if (this.pAlive && Math.hypot(this.px - pr.x, this.pz - pr.z) <= pr.splashRadius) {
        this.pBoogieTimer = 4.2;
        this.buildMode = false;
        this.buildPreviewGroup.visible = false;
      }
      if (this.twoPlayerMode && this.p2Alive && Math.hypot(this.p2x - pr.x, this.p2z - pr.z) <= pr.splashRadius) {
        this.p2BoogieTimer = 4.2;
        this.p2BuildMode = false;
      }
      if (hitAnyBot && pr.ownerId === 'player') {
        this.shotsHit += 1;
        this.hitmarkerTimer = 0.2;
        this.audio.playHitmarker(false);
        this.showEventBanner('BOOGIE BOMB HIT!');
      }
      return;
    }

    if (pr.kind === 'shockwave') {
      this.audio.playExplosion(0.75);
      this.spawnShockwaveDome(pr.x, pr.y, pr.z, 0x38e4ff, pr.splashRadius * 0.95, 0.34);
      this.spawnShockwaveDome(pr.x, pr.y + 0.2, pr.z, 0xa855f7, pr.splashRadius * 0.65, 0.26);
      this.spawnShockwaveRing(pr.x, pr.y, pr.z, 0x38e4ff, pr.splashRadius * 1.4);
      this.spawnShockwaveRing(pr.x, pr.y + 0.4, pr.z, 0xe0f2fe, pr.splashRadius * 1.05);
      this.spawnShockwaveRing(pr.x, pr.y + 0.7, pr.z, 0xc084fc, pr.splashRadius * 0.72);
      this.spawnParticles(pr.x, pr.y + 0.5, pr.z, 0x38e4ff, 34);
      this.spawnParticles(pr.x, pr.y + 0.7, pr.z, 0xe0f2fe, 24);
      const p1DirX = pr.launchDirX ?? -Math.sin(this.pYaw);
      const p1DirZ = pr.launchDirZ ?? -Math.cos(this.pYaw);
      const p2DirX = pr.launchDirX ?? -Math.sin(this.p2Yaw);
      const p2DirZ = pr.launchDirZ ?? -Math.cos(this.p2Yaw);
      // Launch P1, P2, and nearby bots with massive dash-knockback + fall immunity
      if (this.pAlive) {
        const imp = computeShockwaveImpulse(this.px, this.py, this.pz, pr.x, pr.y, pr.z, pr.splashRadius, p1DirX, p1DirZ);
        if (imp.hit) {
          this.pvx += imp.vx;
          this.pvy = Math.max(this.pvy, imp.vy);
          this.pvz += imp.vz;
          this.pGrounded = false;
          this.pFallImmune = true;
          this.pFovKick = Math.max(this.pFovKick, 12.5);
          this.cameraTrauma = Math.min(0.85, this.cameraTrauma + 0.42);
        }
      }
      if (this.twoPlayerMode && this.p2Alive) {
        const imp2 = computeShockwaveImpulse(this.p2x, this.p2y, this.p2z, pr.x, pr.y, pr.z, pr.splashRadius, p2DirX, p2DirZ);
        if (imp2.hit) {
          this.p2vx += imp2.vx;
          this.p2vy = Math.max(this.p2vy, imp2.vy);
          this.p2vz += imp2.vz;
          this.p2Grounded = false;
          this.p2FallImmune = true;
        }
      }
      for (const bot of this.bots) {
        if (!bot.alive || bot.state === 'WAITING') continue;
        const impB = computeShockwaveImpulse(bot.x, bot.y, bot.z, pr.x, pr.y, pr.z, pr.splashRadius);
        if (impB.hit) {
          bot.vx += impB.vx;
          bot.vy = Math.max(bot.vy, impB.vy);
          bot.vz += impB.vz;
          bot.grounded = false;
        }
      }
      // Shatter player-built structures in shockwave blast radius
      for (let si = this.placedStructures.length - 1; si >= 0; si--) {
        const st = this.placedStructures[si];
        if (Math.hypot(st.x - pr.x, st.z - pr.z) <= pr.splashRadius && Math.abs(st.y - pr.y) <= 7.5) {
          this.worldScene.remove(st.mesh);
          for (const cid of st.colliderIds) this.removeColliderById(cid);
          this.placedStructures.splice(si, 1);
          this.spawnParticles(st.x, st.y + 1.2, st.z, 0xe0f2fe, 10);
        }
      }
      return;
    }

    if (pr.kind === 'chug_splash') {
      this.spawnShockwaveDome(pr.x, pr.y, pr.z, 0x00e5ff, pr.splashRadius * 0.72, 0.3);
      this.spawnShockwaveRing(pr.x, pr.y, pr.z, 0x00e5ff, pr.splashRadius * 1.15);
      this.spawnShockwaveRing(pr.x, pr.y + 0.3, pr.z, 0x4ade80, pr.splashRadius * 0.8);
      this.spawnParticles(pr.x, pr.y + 0.5, pr.z, 0x00e5ff, 26);
      this.spawnParticles(pr.x, pr.y + 0.7, pr.z, 0x4ade80, 18);
      this.audio.playPickup();
      if (this.pAlive && Math.hypot(this.px - pr.x, this.pz - pr.z) <= pr.splashRadius) {
        const res = computeChugSplashHeal(this.pHealth, this.pShield, 35);
        this.pHealth = res.health;
        this.pShield = res.shield;
      }
      if (this.twoPlayerMode && this.p2Alive && Math.hypot(this.p2x - pr.x, this.p2z - pr.z) <= pr.splashRadius) {
        const res2 = computeChugSplashHeal(this.p2Health, this.p2Shield, 35);
        this.p2Health = res2.health;
        this.p2Shield = res2.shield;
      }
      return;
    }

    this.audio.playExplosion(1 - Math.min(0.9, distToPlayer / 90));
    if (pr.kind === 'boom_bolt') {
      this.spawnShockwaveDome(pr.x, pr.y, pr.z, 0xf97316, pr.splashRadius * 0.82, 0.3);
      this.spawnShockwaveRing(pr.x, pr.y, pr.z, 0xfacc15, pr.splashRadius * 1.25);
    }
    this.spawnParticles(pr.x, pr.y + 0.4, pr.z, 0xf97316, 26);
    this.spawnParticles(pr.x, pr.y + 0.6, pr.z, 0xfacc15, 16);
    if (distToPlayer < 25) {
      this.cameraTrauma = Math.min(0.85, this.cameraTrauma + 0.45);
    }

    for (const bot of this.bots) {
      if (!bot.alive || bot.state === 'WAITING') continue;
      const d = Math.hypot(bot.x - pr.x, bot.z - pr.z);
      if (d <= pr.splashRadius) {
        const dmg = Math.round(pr.damage * (1 - (d / pr.splashRadius) * 0.55));
        this.damageBot(bot, dmg, pr.ownerId, pr.weaponName, false, bot.x, bot.y + 1.2, bot.z, pr.ownerId === 'player2' ? 'Player 2' : 'Player 1');
        if (pr.ownerId === 'player') {
          this.shotsHit += 1;
          this.hitmarkerTimer = 0.2;
          this.audio.playHitmarker(false);
        } else if (pr.ownerId === 'player2') {
          this.p2HitmarkerTimer = 0.2;
          this.audio.playHitmarker(false);
        }
      }
    }

    if (this.pAlive) {
      const d3 = Math.hypot(this.px - pr.x, this.py + 0.9 - pr.y, this.pz - pr.z);
      if (pr.kind === 'rocket' && pr.ownerId === 'player') {
        const rj = computeRocketJumpImpulse(this.px, this.py, this.pz, pr.x, pr.y, pr.z, pr.splashRadius);
        if (rj.hit) {
          this.pvx += rj.vx;
          this.pvy = Math.max(this.pvy, rj.vy);
          this.pvz += rj.vz;
          this.pGrounded = false;
          this.pFallImmune = true;
          const safeSelfDmg = Math.min(rj.selfDamage, Math.max(0, Math.floor(this.pHealth + this.pShield - 1)));
          if (safeSelfDmg > 0) this.damagePlayer(safeSelfDmg, 'Rocket Jump', pr.weaponName, false);
        }
      } else if (d3 <= pr.splashRadius) {
        const dmg = Math.round(pr.damage * (1 - (d3 / pr.splashRadius) * 0.6));
        const attacker = pr.ownerId === 'player2' ? 'Player 2' : pr.ownerId === 'player' ? 'Yourself' : pr.weaponName;
        this.damagePlayer(dmg, attacker, pr.weaponName, false);
        if (pr.ownerId === 'player2') {
          this.p2HitmarkerTimer = 0.2;
          this.audio.playHitmarker(false);
        }
      }
    }

    if (this.twoPlayerMode && this.p2Alive) {
      const d3p2 = Math.hypot(this.p2x - pr.x, this.p2y + 0.9 - pr.y, this.p2z - pr.z);
      if (pr.kind === 'rocket' && pr.ownerId === 'player2') {
        const rj = computeRocketJumpImpulse(this.p2x, this.p2y, this.p2z, pr.x, pr.y, pr.z, pr.splashRadius);
        if (rj.hit) {
          this.p2vx += rj.vx;
          this.p2vy = Math.max(this.p2vy, rj.vy);
          this.p2vz += rj.vz;
          this.p2Grounded = false;
          this.p2FallImmune = true;
          const safeSelfDmg2 = Math.min(rj.selfDamage, Math.max(0, Math.floor(this.p2Health + this.p2Shield - 1)));
          if (safeSelfDmg2 > 0) this.damageP2(safeSelfDmg2, 'Rocket Jump', pr.weaponName);
        }
      } else if (d3p2 <= pr.splashRadius) {
        const dmg = Math.round(pr.damage * (1 - (d3p2 / pr.splashRadius) * 0.6));
        const attacker = pr.ownerId === 'player' ? 'Player 1' : pr.ownerId === 'player2' ? 'Yourself' : pr.weaponName;
        const wasShielded = this.p2Shield > 0;
        this.damageP2(dmg, attacker, pr.weaponName);
        const shieldBreak = wasShielded && this.p2Shield === 0;
        if (pr.ownerId === 'player') {
          this.shotsHit += 1;
          this.damageDealt += dmg;
          this.hitmarkerTimer = 0.2;
          this.hitmarkerHeadshot = false;
          this.hitmarkerShieldBreak = shieldBreak;
          this.audio.playHitmarker(false);
          this.spawnDamageNumber(this.p2x, this.p2y + 1.5, this.p2z, dmg, wasShielded, false, shieldBreak);
        }
      }
    }

    if (pr.ownerId === 'player' && netClient.getSnapshot().currentRoom) {
      const onlineDuos = this.isOnlineDuos();
      const myTeamId = onlineDuos ? netClient.getMyTeamId() : 0;
      for (const peer of this.remotePeers.values()) {
        if (!peer.alive) continue;
        if (onlineDuos && (isFriendlyOnlineTarget('island_duos', myTeamId, peer.teamId) || netClient.isTeammate(peer.id))) {
          continue;
        }
        const d3r = Math.hypot(peer.x - pr.x, peer.y + 0.9 - pr.y, peer.z - pr.z);
        if (d3r <= pr.splashRadius) {
          const dmg = Math.round(pr.damage * (1 - (d3r / pr.splashRadius) * 0.6));
          const wasShielded = peer.shield > 0;
          const shieldBreak = wasShielded && peer.shield <= dmg;
          netClient.sendHit(peer.id, dmg, pr.weaponName, false);
          this.shotsHit += 1;
          this.damageDealt += dmg;
          this.hitmarkerTimer = 0.2;
          this.hitmarkerHeadshot = false;
          this.hitmarkerShieldBreak = shieldBreak;
          this.audio.playHitmarker(false);
          this.spawnDamageNumber(peer.x, peer.y + 1.5, peer.z, dmg, wasShielded, false, shieldBreak);
        }
      }
    }

    for (let i = this.placedStructures.length - 1; i >= 0; i--) {
      const st = this.placedStructures[i];
      if (Math.hypot(st.x - pr.x, st.z - pr.z) <= pr.splashRadius + 1.5) {
        this.damageStructure(st, pr.structureDamage);
      }
    }
  }

  private updateTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.age += dt;
      if (tr.age >= 0.08) {
        this.worldScene.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number): void {
    const scaled = this.isMobilePort
      ? Math.max(1, Math.round(count * this.renderBudget.particleBurstScale))
      : count;
    for (let i = 0; i < scaled; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * 7.5;
      slot.vy = 2.0 + Math.random() * 5.0;
      slot.vz = (Math.random() - 0.5) * 7.5;
      slot.gravity = 14;
      slot.age = 0;
      slot.life = 0.28 + Math.random() * 0.25;
      slot.color.setHex(colorHex);
      slot.scale = 0.7 + Math.random() * 0.8;
    }
  }

  private spawnSkydiveContrail(x: number, y: number, z: number, colorHex: number): void {
    const slot = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = (Math.random() - 0.5) * 0.7;
    slot.vy = 1.6 + Math.random() * 1.4;
    slot.vz = (Math.random() - 0.5) * 0.7;
    slot.gravity = -0.9;
    slot.age = 0;
    slot.life = 0.95;
    slot.color.setHex(colorHex);
    slot.scale = 3.1;
  }

  private spawnBlueTeleportParticles(x: number, y: number, z: number, count: number): void {
    const palette = [0x38e4ff, 0x38bdf8, 0x7dd3fc, 0x2563eb, 0xffffff];
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.12 + Math.random() * 0.65;
      slot.active = true;
      slot.x = x + Math.cos(ang) * rad;
      slot.y = y + Math.random() * 1.4;
      slot.z = z + Math.sin(ang) * rad;
      slot.vx = Math.cos(ang) * (0.4 + Math.random() * 1.1);
      slot.vy = 2.6 + Math.random() * 4.4;
      slot.vz = Math.sin(ang) * (0.4 + Math.random() * 1.1);
      slot.gravity = -3.8; // accelerates upward into the drone!
      slot.age = 0;
      slot.life = 0.45 + Math.random() * 0.42;
      slot.color.setHex(palette[i % palette.length]);
      slot.scale = 0.9 + Math.random() * 1.15;
    }
  }

  private spawnVictoryFireworks(x: number, y: number, z: number): void {
    const palette = [0xfacc15, 0x38e4ff, 0xf97316, 0x4ade80, 0xffffff];
    const ox = x + (Math.random() - 0.5) * 4.5;
    const oy = y + Math.random() * 1.8;
    const oz = z + (Math.random() - 0.5) * 4.5;
    for (let i = 0; i < 20; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.MAX_PARTICLES;
      const theta = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 4.5;
      slot.active = true;
      slot.x = ox;
      slot.y = oy;
      slot.z = oz;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = 1.8 + Math.random() * 4.5;
      slot.vz = Math.sin(theta) * spd;
      slot.gravity = 9.5;
      slot.age = 0;
      slot.life = 0.55 + Math.random() * 0.35;
      slot.color.setHex(palette[i % palette.length]);
      slot.scale = 0.9 + Math.random() * 0.9;
    }
  }

  private cancelEliminationDroneForRig(targetRig: CharacterRig): void {
    for (let i = this.eliminationDrones.length - 1; i >= 0; i--) {
      if (this.eliminationDrones[i].targetRig === targetRig) {
        this.worldScene.remove(this.eliminationDrones[i].group);
        this.eliminationDrones.splice(i, 1);
      }
    }
    targetRig.root.scale.setScalar(1);
    targetRig.root.visible = true;
    targetRig.poseInitialized = false;
  }

  private spawnEliminationDrone(
    x: number,
    y: number,
    z: number,
    targetRig: CharacterRig,
    isPlayer: boolean
  ): void {
    const group = createEliminationDroneModel();
    group.position.set(x, y + 6.5, z);
    const beam = group.getObjectByName('droneBeam');
    const ring = group.getObjectByName('droneHoloRing');
    if (beam) beam.visible = false;
    if (ring) ring.visible = false;
    this.worldScene.add(group);
    this.eliminationDrones.push({
      group,
      x,
      y: y + 6.5,
      z,
      baseY: y,
      age: 0,
      duration: 2.05,
      targetRig,
      isPlayer,
      pulseAccum: 0,
    });
    this.spawnBlueTeleportParticles(x, y + 0.3, z, isPlayer ? 24 : 14);
  }

  private updateEliminationDrones(dt: number): void {
    for (let i = this.eliminationDrones.length - 1; i >= 0; i--) {
      const dr = this.eliminationDrones[i];
      // Safety net: never keep squashing a rig if its actor has already respawned/redeployed!
      const actorAlreadyAlive =
        (dr.targetRig === this.playerRig && this.pAlive) ||
        (dr.targetRig === this.p2Rig && this.p2Alive) ||
        this.bots.some((b) => b.rig === dr.targetRig && b.alive);
      if (actorAlreadyAlive) {
        this.worldScene.remove(dr.group);
        this.eliminationDrones.splice(i, 1);
        dr.targetRig.root.scale.setScalar(1);
        dr.targetRig.root.visible = true;
        dr.targetRig.shadowDisc.visible = true;
        dr.targetRig.heldWeaponGroup.visible = true;
        continue;
      }
      dr.age += dt;
      const hoverY = dr.baseY + 2.75;
      const beam = dr.group.getObjectByName('droneBeam');
      const ring = dr.group.getObjectByName('droneHoloRing');

      if (dr.age < 0.42) {
        // Phase 1: Rapid drop into hover above eliminated character
        const t = dr.age / 0.42;
        const ease = 1 - (1 - t) * (1 - t);
        dr.y = dr.baseY + 6.5 + (hoverY - (dr.baseY + 6.5)) * ease;
        dr.group.rotation.y += dt * 4.5;
      } else if (dr.age < 1.55) {
        // Phase 2: Lock cyan tractor beam & beam character up into blue pixel particles
        dr.y = hoverY + Math.sin(dr.age * 12) * 0.08;
        dr.group.rotation.y += dt * 2.4;
        if (beam) {
          beam.visible = true;
          const pulse = 0.85 + Math.sin(dr.age * 28) * 0.2;
          beam.scale.set(pulse, 1, pulse);
        }
        if (ring) {
          ring.visible = true;
          const beamT = (dr.age - 0.42) / 1.13;
          ring.position.y = -2.4 + beamT * 2.1;
          ring.rotation.z += dt * 6;
        }
        dr.pulseAccum += dt;
        if (dr.pulseAccum >= 0.09) {
          dr.pulseAccum = 0;
          this.spawnBlueTeleportParticles(dr.x, dr.baseY + 0.2, dr.z, dr.isPlayer ? 12 : 7);
        }
        // Dematerialize character rig into vertical blue teleport stretch & vanish
        const vanishT = Math.min(1, Math.max(0, (dr.age - 0.55) / 0.82));
        if (vanishT < 1) {
          const xzScale = Math.max(0.05, 1 - vanishT * 0.92);
          const yScale = 1 + vanishT * 0.55;
          dr.targetRig.root.scale.set(xzScale, yScale, xzScale);
          dr.targetRig.root.position.y = dr.baseY + vanishT * 0.75;
          dr.targetRig.root.visible = Math.floor(dr.age * 24) % 3 !== 0 || vanishT < 0.35;
        } else {
          dr.targetRig.root.visible = false;
        }
      } else {
        // Phase 3: Snap beam shut & shoot skyward
        if (beam) beam.visible = false;
        if (ring) ring.visible = false;
        dr.targetRig.root.visible = false;
        const flyT = (dr.age - 1.55) / 0.5;
        dr.y = hoverY + flyT * flyT * 22;
      }

      dr.group.position.set(dr.x, dr.y, dr.z);

      if (dr.age >= dr.duration) {
        this.worldScene.remove(dr.group);
        this.eliminationDrones.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (1 - p.age / p.life);
      _scale.set(s, s, s);
      _v1.set(p.x, p.y, p.z);
      _quat.identity();
      _mat4.compose(_v1, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnDamageNumber(
    wx: number,
    wy: number,
    wz: number,
    amount: number,
    isShield: boolean,
    isHeadshot: boolean,
    shieldBreak = false
  ): void {
    this.damageNumbers.push({
      id: ++this.dmgSeq,
      wx,
      wy,
      wz,
      x: 50,
      y: 50,
      amount,
      isShield,
      isHeadshot,
      shieldBreak,
      age: 0,
    });
  }

  private updateDamageNumbers(dt: number): void {
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const dn = this.damageNumbers[i];
      dn.age += dt;
      dn.wy += dt * 1.4;
      if (dn.age > 0.85) {
        this.damageNumbers.splice(i, 1);
        continue;
      }
      _v1.set(dn.wx, dn.wy, dn.wz).project(this.worldCam);
      if (_v1.z >= -1 && _v1.z <= 1) {
        dn.x = (_v1.x * 0.5 + 0.5) * 100;
        dn.y = (-_v1.y * 0.5 + 0.5) * 100;
      } else {
        dn.x = -200;
      }
    }
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, isPlayerInvolved: boolean): void {
    this.killFeed.unshift({
      id: ++this.killFeedSeq,
      killer,
      victim,
      weapon,
      isPlayerInvolved,
      timestamp: this.matchTime,
    });
    if (this.killFeed.length > 4) this.killFeed.length = 4;
  }

  private updateBots(dt: number): void {
    this.botAiBatch = (this.botAiBatch + 1) % 3;
    this.mobileFrameTick = (this.mobileFrameTick + 1) & 1023;
    const isMob = this.isMobilePort;
    const midSq = this.renderBudget.botMidDistSq;
    const farSq = this.renderBudget.botFarDistSq;

    for (let idx = 0; idx < this.bots.length; idx++) {
      const bot = this.bots[idx];
      if (!bot.alive) {
        if (bot.koTimer > 0) {
          bot.koTimer -= dt;
          animateCharacterRig(bot.rig, 'defeat', this.elapsed, 0, true, false, null, dt, 0);
        }
        continue;
      }

      if (isMob && bot.state !== 'WAITING' && bot.state !== 'DROPPING' && bot.id !== this.bossBotId) {
        const dxB = bot.x - this.px;
        const dzB = bot.z - this.pz;
        const distSqB = dxB * dxB + dzB * dzB;
        if (shouldSkipDistantBotUpdate(distSqB, this.mobileFrameTick, idx, true, midSq, farSq)) {
          continue;
        }
      }

      // Bots riding inside the Battle Bus stay completely inactive & hidden until their drop slot
      if (bot.state === 'WAITING') {
        bot.rig.root.visible = false;
        bot.rig.glider.visible = false;
        continue;
      }

      // Dropping bots skydive visibly with contrails toward their chosen POI, then deploy glider high up
      if (bot.state === 'DROPPING') {
        const gY = Math.max(WATER_LEVEL + 0.2, groundHeightAt(bot.x, bot.z, this.activeMapId));
        const bAlt = bot.y - gY;
        const gliderOpen = bAlt < 105;
        bot.rig.glider.visible = gliderOpen;
        bot.rig.glider.scale.setScalar(gliderOpen ? 1.22 : 1.0);
        bot.rig.heldWeaponGroup.visible = false;
        bot.rig.shadowDisc.visible = false;

        const toDX = bot.targetX - bot.x;
        const toDZ = bot.targetZ - bot.z;
        const dH = Math.hypot(toDX, toDZ);
        const desiredVx = dH > 1.5 ? (toDX / dH) * (gliderOpen ? 15.5 : 14.2) : 0;
        const desiredVz = dH > 1.5 ? (toDZ / dH) * (gliderOpen ? 15.5 : 14.2) : 0;
        bot.vx = THREE.MathUtils.lerp(bot.vx, desiredVx, 1 - Math.exp(-1.6 * dt));
        bot.vz = THREE.MathUtils.lerp(bot.vz, desiredVz, 1 - Math.exp(-1.6 * dt));
        bot.x = THREE.MathUtils.clamp(bot.x + bot.vx * dt, -ISLAND_HALF_SIZE + 8, ISLAND_HALF_SIZE - 8);
        bot.z = THREE.MathUtils.clamp(bot.z + bot.vz * dt, -ISLAND_HALF_SIZE + 8, ISLAND_HALF_SIZE - 8);
        if (Math.hypot(bot.vx, bot.vz) > 0.5) {
          bot.yaw = Math.atan2(bot.vx, bot.vz);
          bot.rig.root.rotation.y = bot.yaw;
        }
        const fallRate = gliderOpen ? 6.2 : 12.6 + (idx % 4) * 0.55;
        bot.y -= fallRate * dt;

        if (!gliderOpen && Math.random() < 0.58) {
          this.spawnSkydiveContrail(bot.x, bot.y + 1.25, bot.z, idx % 2 === 0 ? 0xffffff : 0x7dd3fc);
        }

        if (bot.y <= gY) {
          bot.y = gY;
          bot.vx = 0;
          bot.vz = 0;
          bot.rig.glider.visible = false;
          bot.rig.glider.scale.setScalar(1.0);
          bot.rig.heldWeaponGroup.visible = true;
          bot.rig.shadowDisc.visible = true;
          bot.state = 'LANDING';
          bot.decisionTimer = 0.85 + (idx % 3) * 0.25;
        }
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        animateCharacterRig(bot.rig, gliderOpen ? 'fall' : 'skydive', this.elapsed + idx, 0, false, false, null, dt, 0);
        continue;
      }

      // Brief unarmed landing pose right after touching down before running for loot
      if (bot.state === 'LANDING') {
        bot.decisionTimer -= dt;
        bot.rig.heldWeaponGroup.visible = true;
        bot.rig.shadowDisc.visible = true;
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        animateCharacterRig(bot.rig, 'land', this.elapsed + idx, 0, true, false, null, dt, 0);
        if (bot.decisionTimer <= 0) {
          bot.state = 'LOOTING';
          bot.decisionTimer = 0.1;
        }
        continue;
      }

      // Storm damage on bots (Island mode only)
      if (this.activeGameMode !== 'arena_1v1' && isInsideStorm(bot.x, bot.z, this.storm)) {
        bot.health -= this.storm.damagePerSec * dt;
        if (bot.health <= 0) {
          this.damageBot(bot, 999, 'storm', 'The Storm', false, bot.x, bot.y, bot.z, 'The Storm');
          continue;
        }
      }

      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      bot.shootTimer = Math.max(0, bot.shootTimer - dt);
      bot.hitFlashTimer = Math.max(0, bot.hitFlashTimer - dt);
      bot.buildCooldown = Math.max(0, bot.buildCooldown - dt);
      if (bot.jumpCooldown && bot.jumpCooldown > 0) bot.jumpCooldown = Math.max(0, bot.jumpCooldown - dt);
      bot.decisionTimer -= dt;

      if (bot.boogieTimer > 0) {
        bot.boogieTimer = Math.max(0, bot.boogieTimer - dt);
        bot.reloadTimer = 0;
        bot.rig.heldWeaponGroup.visible = false;
        const danceAng = this.elapsed * 1.4 + idx;
        const moved = this.moveAndCollideActor(
          bot.x,
          bot.y,
          bot.z,
          Math.cos(danceAng) * 2.2 * dt,
          -18 * dt,
          Math.sin(danceAng) * 2.2 * dt,
          0.42,
          1.75
        );
        bot.x = THREE.MathUtils.clamp(moved.x, -ISLAND_HALF_SIZE + 5, ISLAND_HALF_SIZE - 5);
        bot.z = THREE.MathUtils.clamp(moved.z, -ISLAND_HALF_SIZE + 5, ISLAND_HALF_SIZE - 5);
        bot.y = moved.y;
        bot.animState = 'boogie';
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.root.rotation.y = bot.yaw;
        animateCharacterRig(bot.rig, 'boogie', this.elapsed + idx * 0.5, 0, true, true, null, dt, 0);
        continue;
      }

      bot.rig.heldWeaponGroup.visible = true;

      if (bot.reloadTimer > 0 && bot.weaponId !== 'pickaxe') {
        bot.reloadTimer -= dt;
        if (bot.reloadTimer <= 0) {
          bot.ammoInMag = WEAPON_DEFS[bot.weaponId].magSize;
        }
      }

      // Scavenge floor loot and open nearby chests on the island
      if (this.activeGameMode !== 'arena_1v1') {
        for (const p of this.pickups) {
          if (p.collected || !p.item) continue;
          if (Math.hypot(p.x - bot.x, p.z - bot.z) > 2.3 || Math.abs(p.y - bot.y) > 2.2) continue;
          if (p.kind === 'weapon') {
            const wId = p.item.id as WeaponId;
            if (wId === 'pickaxe' || wId === 'boogie_bomb' || wId === 'grappler') continue;
            const wantsGun =
              bot.weaponId === 'pickaxe' ||
              RARITY_MULT[p.item.rarity] > RARITY_MULT[bot.rarity];
            if (wantsGun) {
              bot.weaponId = wId;
              bot.rarity = p.item.rarity;
              bot.ammoInMag = WEAPON_DEFS[wId].magSize;
              bot.reloadTimer = 0;
              while (bot.rig.heldWeaponGroup.children.length > 0) {
                bot.rig.heldWeaponGroup.remove(bot.rig.heldWeaponGroup.children[0]);
              }
              bot.rig.heldWeaponGroup.add(createWeaponModel(bot.weaponId, bot.rarity));
              p.collected = true;
              this.worldScene.remove(p.mesh);
              bot.decisionTimer = 0.1;
              break;
            }
          } else if (p.kind === 'consumable' && (bot.health < 90 || bot.shield < 50)) {
            const res = applyConsumable(bot.health, bot.shield, p.item.id as ConsumableId);
            if (res.changed) {
              bot.health = res.health;
              bot.shield = res.shield;
              p.collected = true;
              this.worldScene.remove(p.mesh);
            }
          }
        }

        if (bot.weaponId === 'pickaxe' || bot.shield < 40) {
          for (const c of this.chests) {
            if (c.opened) continue;
            if (Math.hypot(c.x - bot.x, c.z - bot.z) < 3.1 && Math.abs(c.y - bot.y) < 2.4) {
              c.opened = true;
              this.spawnChestLoot(c.x, c.y, c.z);
              this.spawnParticles(c.x, c.y + 0.8, c.z, 0xfacc15, 10);
              bot.decisionTimer = 0.05;
              break;
            }
          }
        }
      }

      const distP1 = this.pAlive ? Math.hypot(this.px - bot.x, this.pz - bot.z) : Infinity;
      const distP2 = this.twoPlayerMode && this.p2Alive ? Math.hypot(this.p2x - bot.x, this.p2z - bot.z) : Infinity;
      const distToPlayer = Math.min(distP1, distP2);

      // Smart 1v1 Duel Bot behavior: distance-based AR/Pump swapping & tactical building
      if (this.activeGameMode === 'arena_1v1' && bot.id === 'bot_1v1') {
        const duelTarget = distP1 <= distP2 ? (this.pAlive ? 'player' : null) : 'player2';
        bot.targetBotId = duelTarget;
        bot.state = 'ENGAGING';
        if (duelTarget) {
          const coords = this.getBotTargetCoords(duelTarget);
          if (coords) {
            bot.targetX = coords.x;
            bot.targetZ = coords.z;
          }
          const d = Math.min(distP1, distP2);
          const desiredWeapon: WeaponId = d < 10.5 ? 'pump_shotgun' : 'assault_rifle';
          if (d < 10.5 && bot.weaponId !== 'pump_shotgun') {
            bot.weaponId = 'pump_shotgun';
            bot.rarity = 'epic';
            bot.ammoInMag = WEAPON_DEFS.pump_shotgun.magSize;
            bot.reloadTimer = 0;
            while (bot.rig.heldWeaponGroup.children.length > 0) {
              bot.rig.heldWeaponGroup.remove(bot.rig.heldWeaponGroup.children[0]);
            }
            bot.rig.heldWeaponGroup.add(createWeaponModel('pump_shotgun', 'epic'));
          } else if (d >= 12.5 && desiredWeapon === 'assault_rifle' && bot.weaponId !== 'assault_rifle') {
            bot.weaponId = 'assault_rifle';
            bot.rarity = 'legendary';
            bot.ammoInMag = WEAPON_DEFS.assault_rifle.magSize;
            bot.reloadTimer = 0;
            while (bot.rig.heldWeaponGroup.children.length > 0) {
              bot.rig.heldWeaponGroup.remove(bot.rig.heldWeaponGroup.children[0]);
            }
            bot.rig.heldWeaponGroup.add(createWeaponModel('assault_rifle', 'legendary'));
          }

          if (
            bot.buildCooldown <= 0 &&
            Math.abs(bot.x) < 28 &&
            Math.abs(bot.z) < 28
          ) {
            const duelHpRatio = bot.health / Math.max(1, bot.maxHealth);
            const duelHasLOS = this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, coords!.x, coords!.y + 1.2, coords!.z);
            const buildPlan = chooseBotTacticalBuild({
              archetype: 'builder',
              mats: bot.mats ?? 120,
              healthRatio: duelHpRatio,
              threatDist: d,
              wasHitRecently: bot.hitFlashTimer > 0 || this.pShootTimer > 0,
              isReloading: bot.reloadTimer > 0,
              hasLOS: duelHasLOS,
              isDuelBot: true,
              strafeDir: bot.strafeDir,
              flanking: (bot.flankTimer ?? 0) > 0,
            });
            if (buildPlan.shouldBuild) {
              const aimToTargetYaw = Math.atan2(-(coords!.x - bot.x), -(coords!.z - bot.z));
              let placedAny = false;
              for (const bp of buildPlan.pieces) {
                if (Math.abs(bot.x) >= 28 || Math.abs(bot.z) >= 28) break;
                const place = snapToBuildGrid(bot.x, bot.y, bot.z, aimToTargetYaw + bp.yawOffset, bp.piece, this.terrainHeightFn, 0);
                if (!this.placedStructures.some((s) => s.key === place.key)) {
                  this.placeStructure(place, bp.material, 'bot');
                  placedAny = true;
                }
              }
              if (placedAny) {
                bot.buildCooldown = buildPlan.cooldown;
                if (buildPlan.shouldStrafeFlip) bot.strafeDir *= -1;
                if (buildPlan.shouldCrouch) bot.crouchTimer = Math.max(bot.crouchTimer ?? 0, 0.55);
              }
            }
          }
        }
      } else if (distToPlayer < 95 || idx % 3 === this.botAiBatch) {
        this.stepBotDecisions(bot, distP1, distP2);
      }

      // Keep tracking active combat target smoothly while preserving committed flanking arcs around cover
      bot.flankTimer = Math.max(0, (bot.flankTimer ?? 0) - dt);
      if (bot.state === 'ENGAGING' && bot.targetBotId) {
        const liveT = this.getBotTargetCoords(bot.targetBotId);
        if (liveT) {
          if ((bot.flankTimer ?? 0) > 0) {
            const arch = bot.archetype ?? 'rusher';
            const hpRatio = bot.health / Math.max(1, bot.maxHealth);
            const hasLOS = this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, liveT.x, liveT.y + 1.2, liveT.z);
            const flankPt = computeBotFlankPoint({
              botX: bot.x,
              botZ: bot.z,
              targetX: liveT.x,
              targetZ: liveT.z,
              flankSide: bot.flankSide ?? bot.strafeDir,
              archetype: arch,
              weaponRange: WEAPON_DEFS[bot.weaponId].range,
              hasLOS,
              healthRatio: hpRatio,
            });
            bot.targetX = THREE.MathUtils.clamp(flankPt.x, -ISLAND_HALF_SIZE + 12, ISLAND_HALF_SIZE - 12);
            bot.targetZ = THREE.MathUtils.clamp(flankPt.z, -ISLAND_HALF_SIZE + 12, ISLAND_HALF_SIZE - 12);
          } else {
            bot.targetX = liveT.x;
            bot.targetZ = liveT.z;
          }
        }
      }

      // Move bot toward targetX / targetZ with multi-ray obstacle avoidance, stuck recovery & jump climbing
      const toTX = bot.targetX - bot.x;
      const toTZ = bot.targetZ - bot.z;
      const distT = Math.hypot(toTX, toTZ);
      const isDuelBot = this.activeGameMode === 'arena_1v1' && bot.id === 'bot_1v1';

      const moveSpeed =
        isDuelBot
          ? 6.2
          : bot.state === 'MOVING_TO_SAFE_ZONE'
            ? 6.3
            : bot.state === 'ENGAGING'
              ? 4.6
              : bot.weaponId === 'pickaxe'
                ? 5.8
                : 5.2;

      bot.avoidTimer = Math.max(0, (bot.avoidTimer ?? 0) - dt);
      bot.vy = (bot.vy ?? 0) - 22.0 * dt;
      let moveVx = 0;
      let moveVz = 0;
      let moveYaw = bot.yaw;
      let isMoving = false;
      if (distT > (isDuelBot ? 4.2 : 1.8)) {
        isMoving = true;
        let desiredYaw = Math.atan2(toTX, toTZ);
        if (bot.state === 'ENGAGING' && distT < (isDuelBot ? 16 : 14)) {
          desiredYaw += bot.strafeDir * (isDuelBot ? 0.85 : 0.98);
        }

        // Multi-ray fan steering probe with committed detour side so bots route cleanly around walls & never ping-pong
        const probeAngles = [0, 0.45, -0.45, 0.95, -0.95, 1.45, -1.45, 2.0, -2.0, 2.6, -2.6];
        const preferredSign = (bot.avoidDir ?? bot.strafeDir) >= 0 ? 1 : -1;
        let chosenYaw = desiredYaw;
        const fwdBlockedNear = this.isPointBlocked(bot.x + Math.sin(desiredYaw) * 1.85, bot.y, bot.z + Math.cos(desiredYaw) * 1.85);
        const fwdBlockedMid = this.isPointBlocked(bot.x + Math.sin(desiredYaw) * 3.6, bot.y, bot.z + Math.cos(desiredYaw) * 3.6);
        const fwdBlockedFar = this.isPointBlocked(bot.x + Math.sin(desiredYaw) * 5.6, bot.y, bot.z + Math.cos(desiredYaw) * 5.6);
        if (fwdBlockedNear || fwdBlockedMid || fwdBlockedFar || (bot.avoidTimer ?? 0) > 0) {
          let found = false;
          for (const ang of probeAngles) {
            const cand = desiredYaw + ang * preferredSign;
            if (ang === 0 && (bot.avoidTimer ?? 0) > 0.25 && (fwdBlockedNear || fwdBlockedMid)) continue;
            const nBlock = this.isPointBlocked(bot.x + Math.sin(cand) * 1.85, bot.y, bot.z + Math.cos(cand) * 1.85);
            const mBlock = this.isPointBlocked(bot.x + Math.sin(cand) * 3.5, bot.y, bot.z + Math.cos(cand) * 3.5);
            const fBlock = this.isPointBlocked(bot.x + Math.sin(cand) * 5.4, bot.y, bot.z + Math.cos(cand) * 5.4);
            if (!nBlock && !mBlock && !fBlock) {
              chosenYaw = cand;
              found = true;
              break;
            }
          }
          if (!found) {
            for (const ang of probeAngles) {
              const cand = desiredYaw + ang * preferredSign;
              if (!this.isPointBlocked(bot.x + Math.sin(cand) * 1.9, bot.y, bot.z + Math.cos(cand) * 1.9)) {
                chosenYaw = cand;
                found = true;
                break;
              }
            }
          }
          if (!found) {
            chosenYaw = desiredYaw + preferredSign * 2.2;
          }
          if ((bot.avoidTimer ?? 0) <= 0 && (fwdBlockedNear || fwdBlockedMid)) {
            bot.avoidTimer = 0.85;
          }
          // Jump up over low ledges / fences / crates when trying to move forward
          if (fwdBlockedNear && bot.grounded && (bot.jumpCooldown ?? 0) <= 0) {
            bot.vy = 9.2;
            bot.grounded = false;
            bot.jumpCooldown = 1.05;
          }
        } else if (isDuelBot && bot.grounded && distT < 15 && (bot.jumpCooldown ?? 0) <= 0) {
          bot.vy = 8.4;
          bot.grounded = false;
          bot.jumpCooldown = 2.6 + Math.random() * 1.4;
        }

        moveYaw = chosenYaw;
        moveVx = Math.sin(chosenYaw) * moveSpeed;
        moveVz = Math.cos(chosenYaw) * moveSpeed;
      }

      // Bot-to-bot crowd separation force so bots never pile up or get stuck on each other
      let sepX = 0;
      let sepZ = 0;
      for (const other of this.bots) {
        if (other === bot || !other.alive) continue;
        const ox = bot.x - other.x;
        const oz = bot.z - other.z;
        const dSq = ox * ox + oz * oz;
        if (dSq > 0.0001 && dSq < 5.29 && Math.abs(bot.y - other.y) < 2.2) {
          const d = Math.sqrt(dSq);
          const push = ((2.3 - d) / 2.3) * (d < 1.15 ? 7.5 : 4.2);
          const nx = ox / d;
          const nz = oz / d;
          // Push apart + tiny tangential slide so head-on bots glide around each other cleanly
          const sideSign = bot.aiTickOffset % 2 === 0 ? 1 : -1;
          sepX += (nx - nz * 0.35 * sideSign) * push;
          sepZ += (nz + nx * 0.35 * sideSign) * push;
        }
      }

      // Decay knockback velocity smoothly (enables real vehicle ramming push & flight!)
      const kbDrag = Math.exp(-(bot.grounded ? 6.5 : 1.35) * dt);
      bot.vx *= kbDrag;
      bot.vz *= kbDrag;
      if (Math.abs(bot.vx) < 0.06) bot.vx = 0;
      if (Math.abs(bot.vz) < 0.06) bot.vz = 0;

      const totalVx = moveVx + sepX + bot.vx;
      const totalVz = moveVz + sepZ + bot.vz;

      const prevX = bot.x;
      const prevZ = bot.z;
      const moved = this.moveAndCollideActor(
        bot.x,
        bot.y,
        bot.z,
        totalVx * dt,
        bot.vy * dt,
        totalVz * dt,
        0.42,
        1.75,
        bot.grounded
      );
      bot.x = THREE.MathUtils.clamp(moved.x, -ISLAND_HALF_SIZE + 5, ISLAND_HALF_SIZE - 5);
      bot.z = THREE.MathUtils.clamp(moved.z, -ISLAND_HALF_SIZE + 5, ISLAND_HALF_SIZE - 5);
      bot.y = moved.y;
      bot.grounded = moved.grounded;
      if (moved.hitFloor) bot.vy = 0;

      // Robust stuck recovery: jump, step sideways/back away from obstacle, and pick a fresh open waypoint on repeated deadlock
      const actualSpeed = dt > 0.0001 ? Math.hypot(bot.x - prevX, bot.z - prevZ) / dt : 0;
      if (isMoving && actualSpeed < 1.15) {
        bot.stuckTimer = (bot.stuckTimer ?? 0) + dt;
        if (bot.stuckTimer > 0.38) {
          bot.stuckCount = (bot.stuckCount ?? 0) + 1;
          if (bot.grounded && (bot.jumpCooldown ?? 0) <= 0) {
            bot.vy = 9.4;
            bot.grounded = false;
            bot.jumpCooldown = 0.9;
          }
          bot.avoidDir = -((bot.avoidDir ?? bot.strafeDir) >= 0 ? 1 : -1);
          bot.strafeDir = bot.avoidDir;
          bot.avoidTimer = 1.6;
          // Gentle perpendicular/reverse nudge off snagging corner
          const awayAngle = moveYaw + Math.PI * 0.72 * bot.avoidDir;
          bot.vx += Math.sin(awayAngle) * 4.5;
          bot.vz += Math.cos(awayAngle) * 4.5;
          if (bot.stuckCount >= 3) {
            const escAng = Math.random() * Math.PI * 2;
            bot.targetX = THREE.MathUtils.clamp(bot.x + Math.cos(escAng) * 28, -ISLAND_HALF_SIZE + 20, ISLAND_HALF_SIZE - 20);
            bot.targetZ = THREE.MathUtils.clamp(bot.z + Math.sin(escAng) * 28, -ISLAND_HALF_SIZE + 20, ISLAND_HALF_SIZE - 20);
            bot.state = 'LOOTING';
            bot.targetBotId = null;
            bot.stuckCount = 0;
          }
          bot.stuckTimer = 0;
        }
      } else {
        bot.stuckTimer = Math.max(0, (bot.stuckTimer ?? 0) - dt * 2);
        if (actualSpeed > 2.4) bot.stuckCount = 0;
      }

      // Smooth human-like yaw rotation toward movement heading when not locked in combat aim
      let botAimPitch = 0;
      let facingCombat = false;
      bot.burstCooldown = Math.max(0, (bot.burstCooldown ?? 0) - dt);
      bot.aimReactionTimer = Math.max(0, (bot.aimReactionTimer ?? 0) - dt);

      // Combat firing with fair human-like turn speed, reaction delay, burst cadence & spread (NO aimbot)
      if (bot.state === 'ENGAGING' && bot.targetBotId && bot.reloadTimer <= 0 && bot.weaponId !== 'pickaxe') {
        const target = this.getBotTargetCoords(bot.targetBotId);
        if (target) {
          if (bot.lastTargetId !== bot.targetBotId) {
            bot.lastTargetId = bot.targetBotId;
            bot.aimReactionTimer = isDuelBot ? 0.24 + Math.random() * 0.14 : 0.36 + Math.random() * 0.24;
            bot.burstShotsLeft = isDuelBot ? 4 : 3;
          }
          const dx = target.x - bot.x;
          const dy = target.y + 1.15 - (bot.y + 1.3);
          const dz = target.z - bot.z;
          const d = Math.hypot(dx, dz);
          const targetSpeed =
            bot.targetBotId === 'player'
              ? Math.hypot(this.pvx, this.pvz)
              : bot.targetBotId === 'player2'
                ? Math.hypot(this.p2vx, this.p2vz)
                : 3.0;
          const targetYaw = Math.atan2(dx, dz);
          const hpRatio = bot.health / Math.max(1, bot.maxHealth);
          const diffProf = this.getBotDiffProfile();
          const scaledAccuracy = Math.min(
            0.95,
            computeHealthScaledAccuracy(
              bot.accuracy,
              bot.health,
              bot.maxHealth,
              bot.shield,
              bot.maxShield
            ) * diffProf.accuracyMult
          );
          const aimStep = computeBotAimStep(
            bot.yaw,
            targetYaw,
            (isDuelBot ? 3.8 : 2.6) * diffProf.turnRateMult,
            dt,
            scaledAccuracy,
            d,
            targetSpeed,
            isDuelBot,
            hpRatio
          );
          bot.yaw = aimStep.yaw;
          botAimPitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.max(1, d)), -0.55, 0.55);
          facingCombat = true;

          const botRange = Math.min(82, WEAPON_DEFS[bot.weaponId].range * 0.58);
          if (
            d < botRange &&
            aimStep.aimErrorRad < 0.28 &&
            (bot.aimReactionTimer ?? 0) <= 0 &&
            (bot.burstCooldown ?? 0) <= 0 &&
            bot.fireCooldown <= 0 &&
            this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, target.x, target.y + 1.2, target.z)
          ) {
            if (bot.ammoInMag <= 0) {
              bot.reloadTimer = WEAPON_DEFS[bot.weaponId].reloadTime;
              bot.state = 'RELOADING';
            } else {
              const def = WEAPON_DEFS[bot.weaponId];
              bot.fireCooldown =
                (isDuelBot
                  ? (1 / def.fireRate) * (1.85 + Math.random() * 0.9)
                  : (1 / def.fireRate) * (3.1 + Math.random() * 2.1)) * diffProf.fireCooldownMult;
              bot.ammoInMag -= 1;
              bot.shootTimer = 0.14;
              bot.burstShotsLeft = (bot.burstShotsLeft ?? 3) - 1;
              if (bot.burstShotsLeft <= 0) {
                bot.burstCooldown = (isDuelBot ? 0.55 + Math.random() * 0.35 : 0.95 + Math.random() * 0.6) * diffProf.reactionMult;
                bot.burstShotsLeft = isDuelBot ? 3 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2);
              }

              const dir = new THREE.Vector3(Math.sin(bot.yaw), dy / Math.max(1, d), Math.cos(bot.yaw)).normalize();
              const sp = aimStep.spread;
              dir.x += (Math.random() - 0.5) * sp;
              dir.y += (Math.random() - 0.5) * sp * 0.65;
              dir.z += (Math.random() - 0.5) * sp;
              dir.normalize();

              const muzzle = new THREE.Vector3(bot.x, bot.y + 1.35, bot.z);
              this.performHitscanShot(bot.id, bot.weaponId, bot.rarity, muzzle, dir, def.range, muzzle);
              if (distToPlayer < 75) {
                this.audio.playGunshot(bot.weaponId, 1 - distToPlayer / 75);
              }
            }
          }
        }
      } else {
        bot.lastTargetId = null;
        if (isMoving) {
          let yawDiff = moveYaw - bot.yaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          bot.yaw += yawDiff * Math.min(1, dt * 10);
        }
      }

      bot.crouchTimer = Math.max(0, (bot.crouchTimer ?? 0) - dt);
      if (bot.state === 'ENGAGING' && facingCombat && bot.grounded && Math.random() < dt * 0.55 && (bot.crouchTimer ?? 0) <= 0) {
        bot.crouchTimer = 0.45 + Math.random() * 0.4;
      }

      // Exact player animation parity: NEVER overwrite moving gait with frozen 'aim' so bots never glide!
      if (!bot.grounded) {
        bot.animState = bot.vy > 0.5 ? 'jump' : 'fall';
      } else if (bot.reloadTimer > 0) {
        bot.animState = 'reload';
      } else if (bot.shootTimer > 0 && bot.weaponId !== 'pickaxe' && actualSpeed < 1.2) {
        bot.animState = 'shoot';
      } else if ((bot.crouchTimer ?? 0) > 0 && bot.state === 'ENGAGING' && actualSpeed < 4.5) {
        bot.animState = 'crouch';
      } else if (actualSpeed > 7.5) {
        bot.animState = 'sprint';
      } else if (actualSpeed > 4.0) {
        bot.animState = 'run';
      } else if (actualSpeed > 0.7) {
        bot.animState = 'walk';
      } else if (facingCombat) {
        bot.animState = 'aim';
      } else {
        bot.animState = 'idle';
      }

      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
      const isPickaxe = bot.weaponId === 'pickaxe';
      const shootPulse = Math.min(1, bot.shootTimer / 0.14);
      animateCharacterRig(bot.rig, bot.animState, this.elapsed + idx * 0.7, botAimPitch, isPickaxe, false, null, dt, shootPulse);
    }
  }

  private stepBotDecisions(bot: BotActor, distP1: number, distP2: number): void {
    if (bot.boogieTimer > 0) return;
    const arch = bot.archetype ?? 'rusher';

    // Smart real-player tactical cover placement: reload shield wall, L-shaped panic cover, flank wall, or ramp push
    if (
      this.activeGameMode !== 'arena_1v1' &&
      bot.buildCooldown <= 0 &&
      (bot.mats ?? 0) >= 10 &&
      bot.targetBotId
    ) {
      const attacker = this.getBotTargetCoords(bot.targetBotId);
      if (attacker) {
        const threatDistNow = Math.hypot(attacker.x - bot.x, attacker.z - bot.z);
        const hpRatio = bot.health / Math.max(1, bot.maxHealth);
        const hasLOSNow = this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, attacker.x, attacker.y + 1.2, attacker.z);
        const buildPlan = chooseBotTacticalBuild({
          archetype: arch,
          mats: bot.mats ?? 0,
          healthRatio: hpRatio,
          threatDist: threatDistNow,
          wasHitRecently: bot.hitFlashTimer > 0,
          isReloading: bot.reloadTimer > 0,
          hasLOS: hasLOSNow,
          isDuelBot: false,
          strafeDir: bot.strafeDir,
          flanking: (bot.flankTimer ?? 0) > 0,
        });
        if (buildPlan.shouldBuild && (arch === 'builder' || buildPlan.reason !== 'ramp_push' || Math.random() < 0.72)) {
          const aimYaw = Math.atan2(-(attacker.x - bot.x), -(attacker.z - bot.z));
          let placedCount = 0;
          for (const bp of buildPlan.pieces) {
            if ((bot.mats ?? 0) < 10) break;
            const place = snapToBuildGrid(bot.x, bot.y, bot.z, aimYaw + bp.yawOffset, bp.piece, this.terrainHeightFn, 0);
            if (!this.placedStructures.some((s) => s.key === place.key)) {
              this.placeStructure(place, bp.material, 'bot');
              bot.mats = Math.max(0, (bot.mats ?? 0) - 10);
              placedCount += 1;
            }
          }
          if (placedCount > 0) {
            bot.buildCooldown = buildPlan.cooldown;
            if (buildPlan.shouldStrafeFlip) {
              bot.strafeDir *= -1;
              bot.flankSide = -(bot.flankSide ?? bot.strafeDir);
              bot.flankTimer = Math.max(bot.flankTimer ?? 0, 1.5);
            }
            if (buildPlan.shouldCrouch) bot.crouchTimer = 0.55;
          }
        }
      }
    }

    // Real-player healing behavior: pop heals/shields when hurt & out of immediate point-blank pressure
    const nearestThreat = bot.targetBotId ? this.getBotTargetCoords(bot.targetBotId) : null;
    const threatDist = nearestThreat ? Math.hypot(nearestThreat.x - bot.x, nearestThreat.z - bot.z) : Infinity;
    if ((bot.health < 55 || bot.shield < 30) && threatDist > 16 && (bot.healTimer ?? 0) <= 0 && bot.weaponId !== 'pickaxe') {
      bot.healTimer = 4.2 + Math.random() * 2.5;
      if (bot.health < 75) bot.health = Math.min(100, bot.health + 25);
      else bot.shield = Math.min(100, bot.shield + 25);
      this.spawnParticles(bot.x, bot.y + 1.0, bot.z, bot.health < 75 ? 0x4ade80 : 0x38bdf8, 8);
    }
    if ((bot.healTimer ?? 0) > 0) bot.healTimer = Math.max(0, (bot.healTimer ?? 0) - 0.15);

    // Priority 1: Escape Storm early (especially survivors and during active shrink!)
    const stormEdgeFactor = this.storm.isShrinking
      ? arch === 'survivor'
        ? 0.62
        : 0.74
      : arch === 'survivor'
        ? 0.72
        : 0.85;
    if (isInsideStorm(bot.x, bot.z, this.storm) || Math.hypot(bot.x - this.storm.currentX, bot.z - this.storm.currentZ) > this.storm.currentRadius * stormEdgeFactor) {
      bot.state = 'MOVING_TO_SAFE_ZONE';
      bot.targetX = this.storm.targetX + (Math.random() - 0.5) * 28;
      bot.targetZ = this.storm.targetZ + (Math.random() - 0.5) * 28;
      bot.targetBotId = null;
      return;
    }

    // Priority 1.5: Unarmed bots (and looters with low rarity) prioritize scavenging weapons & chests in their OWN area!
    const wantsBetterLoot = bot.weaponId === 'pickaxe' || (arch === 'looter' && bot.rarity === 'common' && threatDist > 22);
    if (wantsBetterLoot) {
      bot.targetBotId = null;
      let bestLootDist = 64;
      let lx = bot.targetX;
      let lz = bot.targetZ;
      let foundLoot = false;
      for (const p of this.pickups) {
        if (p.collected || p.kind !== 'weapon' || !p.item) continue;
        if (p.item.id === 'pickaxe' || p.item.id === 'boogie_bomb') continue;
        if (bot.weaponId !== 'pickaxe' && RARITY_MULT[p.item.rarity] <= RARITY_MULT[bot.rarity]) continue;
        const d = Math.hypot(p.x - bot.x, p.z - bot.z);
        if (d < bestLootDist) {
          bestLootDist = d;
          lx = p.x;
          lz = p.z;
          foundLoot = true;
        }
      }
      if (!foundLoot) {
        let bestChestDist = 72;
        for (const c of this.chests) {
          if (c.opened) continue;
          const d = Math.hypot(c.x - bot.x, c.z - bot.z);
          if (d < bestChestDist) {
            bestChestDist = d;
            lx = c.x;
            lz = c.z;
            foundLoot = true;
          }
        }
      }
      if (foundLoot) {
        bot.state = 'LOOTING';
        bot.targetX = lx;
        bot.targetZ = lz;
        bot.decisionTimer = 1.2;
        return;
      }
      if (bot.decisionTimer <= 0) {
        bot.decisionTimer = 1.8 + Math.random() * 1.4;
        const activePois = getIslandPois(this.activeMapId);
        const ownPoi = activePois[bot.targetPoiIdx % activePois.length];
        bot.state = 'LOOTING';
        bot.targetX = ownPoi.x + (Math.random() - 0.5) * 44;
        bot.targetZ = ownPoi.z + (Math.random() - 0.5) * 44;
      }
      return;
    }

    // Priority 2: Engage enemies genuinely spotted by THIS bot (LOS or close footsteps — NO player-magnet wallhacks!)
    if (this.matchTime < 4) return;
    if (bot.decisionTimer > 0 && bot.state === 'ENGAGING' && bot.targetBotId) return;

    let bestTargetId: string | null = null;
    let bestDist = arch === 'sniper' ? 92 : arch === 'rusher' ? 76 : 68;

    const isBlueAlly = this.activeGameMode === 'team_rumble' && bot.team === 'blue';
    if (!isBlueAlly && this.pAlive && this.screen === 'playing' && distP1 < bestDist) {
      if (distP1 < 24 || this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, this.px, this.py + 1.2, this.pz)) {
        bestDist = distP1;
        bestTargetId = 'player';
      }
    }
    if (!isBlueAlly && this.twoPlayerMode && this.p2Alive && this.screen === 'playing' && distP2 < bestDist) {
      if (distP2 < 24 || this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, this.p2x, this.p2y + 1.2, this.p2z)) {
        bestDist = distP2;
        bestTargetId = 'player2';
      }
    }
    const splitCountBots = this.getEffectiveSplitCount();
    for (const ep of this.extraPlayers) {
      if (ep.slotNum > splitCountBots || !ep.alive || isBlueAlly || this.screen !== 'playing') continue;
      const distE = Math.hypot(ep.x - bot.x, ep.z - bot.z);
      if (distE < bestDist && (distE < 24 || this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, ep.x, ep.y + 1.2, ep.z))) {
        bestDist = distE;
        bestTargetId = `player${ep.slotNum}`;
      }
    }
    for (const other of this.bots) {
      if (!other.alive || other.state === 'WAITING' || other.state === 'DROPPING' || other.id === bot.id) continue;
      if (this.activeGameMode === 'team_rumble' && bot.team && other.team === bot.team) continue;
      const d = Math.hypot(other.x - bot.x, other.z - bot.z);
      if (d < bestDist && (d < 26 || this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, other.x, other.y + 1.2, other.z))) {
        bestDist = d;
        bestTargetId = other.id;
      }
    }

    if (bestTargetId) {
      bot.targetBotId = bestTargetId;
      bot.state = 'ENGAGING';
      const coords = this.getBotTargetCoords(bestTargetId);
      if (coords) {
        const hpRatio = bot.health / Math.max(1, bot.maxHealth);
        const hasLOSNow = this.hasLineOfSight(bot.x, bot.y + 1.35, bot.z, coords.x, coords.y + 1.2, coords.z);
        const shouldFlank =
          arch === 'flanker' ||
          arch === 'sniper' ||
          !hasLOSNow ||
          hpRatio < 0.55 ||
          (arch === 'rusher' && bestDist > 12) ||
          (arch === 'builder' && Math.random() < 0.5);
        if (shouldFlank) {
          if (!bot.flankSide || Math.random() < 0.25) {
            bot.flankSide = bot.strafeDir >= 0 ? 1 : -1;
          }
          const flankPt = computeBotFlankPoint({
            botX: bot.x,
            botZ: bot.z,
            targetX: coords.x,
            targetZ: coords.z,
            flankSide: bot.flankSide,
            archetype: arch,
            weaponRange: WEAPON_DEFS[bot.weaponId].range,
            hasLOS: hasLOSNow,
            healthRatio: hpRatio,
          });
          bot.targetX = THREE.MathUtils.clamp(flankPt.x, -ISLAND_HALF_SIZE + 12, ISLAND_HALF_SIZE - 12);
          bot.targetZ = THREE.MathUtils.clamp(flankPt.z, -ISLAND_HALF_SIZE + 12, ISLAND_HALF_SIZE - 12);
          bot.flankTimer = arch === 'flanker' ? 2.4 : !hasLOSNow ? 2.0 : 1.5;
        } else {
          bot.targetX = coords.x;
          bot.targetZ = coords.z;
          bot.flankTimer = 0;
        }
      }
      bot.decisionTimer = 1.4;
      if (Math.random() < 0.28) {
        bot.strafeDir *= -1;
        bot.flankSide = -(bot.flankSide ?? bot.strafeDir);
      }
      return;
    }

    // Priority 3: Organic independent map rotation — bots loot/patrol POIs inside safe zone with their OWN brain
    if (bot.decisionTimer <= 0) {
      bot.decisionTimer = 2.6 + Math.random() * 2.4;
      bot.targetBotId = null;

      // Upgrade weapon if a strictly better pickup is nearby
      for (const p of this.pickups) {
        if (
          !p.collected &&
          p.kind === 'weapon' &&
          p.item &&
          p.item.id !== 'boogie_bomb' &&
          RARITY_MULT[p.item.rarity] > RARITY_MULT[bot.rarity] &&
          Math.hypot(p.x - bot.x, p.z - bot.z) < 24
        ) {
          bot.state = 'LOOTING';
          bot.targetX = p.x;
          bot.targetZ = p.z;
          return;
        }
      }

      // Periodically rotate to a new in-zone POI across the WHOLE map (independent of player!)
      const activePois = getIslandPois(this.activeMapId);
      const insidePois = activePois.filter((p) => !isInsideStorm(p.x, p.z, this.storm));
      const pool = insidePois.length > 0 ? insidePois : activePois;
      const pick =
        arch === 'survivor' && Math.random() < 0.55
          ? { x: this.storm.targetX, z: this.storm.targetZ }
          : pool[Math.floor(Math.random() * pool.length)];
      bot.state = 'EXPLORING';
      bot.targetX = THREE.MathUtils.clamp(pick.x + (Math.random() - 0.5) * 56, -ISLAND_HALF_SIZE + 20, ISLAND_HALF_SIZE - 20);
      bot.targetZ = THREE.MathUtils.clamp(pick.z + (Math.random() - 0.5) * 56, -ISLAND_HALF_SIZE + 20, ISLAND_HALF_SIZE - 20);
    }
  }

  private notifyBotsOfGunfire(x: number, z: number, shooterId: string, radius: number): void {
    for (const bot of this.bots) {
      if (!bot.alive || bot.id === shooterId || bot.state === 'WAITING' || bot.state === 'DROPPING' || bot.state === 'LANDING') continue;
      if (bot.weaponId === 'pickaxe' || bot.boogieTimer > 0) continue;
      const d = Math.hypot(bot.x - x, bot.z - z);
      if (d > radius) continue;
      if (bot.state === 'ENGAGING' && bot.targetBotId) {
        const curT = this.getBotTargetCoords(bot.targetBotId);
        if (curT && Math.hypot(curT.x - bot.x, curT.z - bot.z) < d * 0.85) continue;
      }
      bot.state = 'ENGAGING';
      bot.targetBotId = shooterId;
      bot.targetX = x + (Math.random() - 0.5) * 8;
      bot.targetZ = z + (Math.random() - 0.5) * 8;
      bot.decisionTimer = 2.6;
    }
  }

  private getBotTargetCoords(id: string): { x: number; y: number; z: number } | null {
    if (id === 'player') {
      return this.pAlive ? { x: this.px, y: this.py, z: this.pz } : null;
    }
    if (id === 'player2') {
      return this.twoPlayerMode && this.p2Alive ? { x: this.p2x, y: this.p2y, z: this.p2z } : null;
    }
    if (id === 'player3' || id === 'player4') {
      const ep = this.extraPlayers.find((p) => `player${p.slotNum}` === id && p.slotNum <= this.getEffectiveSplitCount() && p.alive);
      return ep ? { x: ep.x, y: ep.y, z: ep.z } : null;
    }
    const b = this.bots.find((x) => x.id === id && x.alive);
    return b ? { x: b.x, y: b.y, z: b.z } : null;
  }

  private isPointBlocked(x: number, y: number, z: number): boolean {
    for (const col of this.builtWorld.colliders) {
      if (col.isRamp) continue;
      if (y + 1.5 > col.minY && y + 0.3 < col.maxY && x > col.minX - 0.5 && x < col.maxX + 0.5 && z > col.minZ - 0.5 && z < col.maxZ + 0.5) {
        return true;
      }
    }
    return false;
  }

  private hasLineOfSight(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): boolean {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.5) return true;
    const o = new THREE.Vector3(x1, y1, z1);
    const d = new THREE.Vector3(dx / dist, dy / dist, dz / dist);
    for (const col of this.builtWorld.colliders) {
      const t = this.rayIntersectBox(o, d, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
      if (t !== null && t > 0.2 && t < dist - 0.4) return false;
    }
    return true;
  }

  private isScopedNow(): boolean {
    const item = this.slots[this.activeSlot];
    const aimingNow =
      this.mouseRight ||
      (this.p1GamepadSnap.connected && this.p1GamepadSnap.aimHeld) ||
      this.touchInput.aimHeld ||
      this.touchAimToggle;
    if (!aimingNow || this.buildMode || !item || item.kind !== 'weapon') return false;
    return !!WEAPON_DEFS[item.id as WeaponId].scoped;
  }

  private updateThirdPersonCamera(dt: number): void {
    const isAiming =
      (this.mouseRight ||
        (this.p1GamepadSnap.connected && this.p1GamepadSnap.aimHeld) ||
        this.touchInput.aimHeld ||
        this.touchAimToggle) &&
      !this.buildMode &&
      this.screen === 'playing';
    const isScoped = this.isScopedNow();
    const isCrouch =
      this.p1Downed ||
      this.keys.has(this.keybind('crouch')) ||
      (!this.twoPlayerMode && this.keys.has('ControlRight')) ||
      this.touchInput.crouchHeld ||
      this.p1CrouchToggled;

    this.pFovKick = THREE.MathUtils.lerp(this.pFovKick, 0, 1 - Math.exp(-8 * dt));
    const isSkydivingNow = this.screen === 'dropping' && !this.isGliding;
    const moveBoostFov = isScoped || isAiming ? 0 : this.pSlide.active ? 11.5 : this.pSlideJumpActive ? 11.0 : this.pIsTacticalSprinting ? 6.5 : 0;
    const targetFov = (isScoped ? 26 : isAiming ? 50 : isSkydivingNow ? 78 : this.isGliding ? 74 : 68 + moveBoostFov) + this.pFovKick;
    this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, 1 - Math.exp(-10 * dt));
    if (Math.abs(this.worldCam.fov - this.currentFov) > 0.05) {
      this.worldCam.fov = this.currentFov;
      this.worldCam.updateProjectionMatrix();
    }

    const activeVeh = this.activeVehicleId ? this.vehicles.find((veh) => veh.id === this.activeVehicleId) : null;
    const vehSpec = activeVeh ? VEHICLE_SPECS[activeVeh.kind] : null;

    // Hide own rig while scoped or inside pickup cab
    if (isScoped || (vehSpec && !vehSpec.riderVisible)) {
      this.playerRig.root.visible = false;
    } else if (this.pAlive && !this.eliminationDrones.some((d) => d.targetRig === this.playerRig)) {
      this.playerRig.root.visible = true;
    }

    const desiredDist = vehSpec
      ? vehSpec.cameraDist
      : isScoped
        ? -0.45
        : isAiming
          ? 2.15
          : isSkydivingNow
            ? 5.6
            : this.isGliding
              ? 5.2
              : this.pSlide.active
                ? 3.32
                : this.pIsTacticalSprinting
                  ? 3.92
                  : 3.75;
    const shoulderOffset = vehSpec || isScoped ? 0 : isAiming ? 0.62 : 0.48;
    const targetEyeH = vehSpec
      ? vehSpec.cameraHeight
      : this.pSlide.active
        ? 0.78
        : isCrouch
          ? 1.12
          : isScoped
            ? 1.66
            : this.pIsTacticalSprinting
              ? 1.44
              : 1.56;
    this.pCamEyeH = THREE.MathUtils.lerp(this.pCamEyeH, targetEyeH, 1 - Math.exp(-12 * dt));
    this.pCamLandDip = THREE.MathUtils.lerp(this.pCamLandDip, 0, 1 - Math.exp(-11 * dt));

    const horizSpeed = Math.hypot(this.pvx, this.pvz);
    let bobY = 0;
    if (!vehSpec && !isScoped && !isAiming && this.pGrounded && !this.pSlide.active && horizSpeed > 1.2) {
      this.pCamBobPhase += dt * (this.pIsTacticalSprinting ? 13.4 : horizSpeed > 4.2 ? 9.6 : 6.4);
      bobY = Math.sin(this.pCamBobPhase) * (this.pIsTacticalSprinting ? 0.048 : horizSpeed > 4.2 ? 0.022 : 0.01);
    }
    const eyeH = this.pCamEyeH - this.pCamLandDip + bobY;

    // Anchor at player's shoulder / eye with live recoil kick applied
    const viewYaw = this.pYaw + this.pRecoilYaw;
    const viewPitch = THREE.MathUtils.clamp(this.pPitch + this.pRecoilPitch, -0.95, 1.05);
    const rightX = Math.cos(viewYaw) * shoulderOffset;
    const rightZ = -Math.sin(viewYaw) * shoulderOffset;
    const anchorX = this.px + rightX;
    const anchorY = this.py + eyeH;
    const anchorZ = this.pz + rightZ;

    // Desired offset backward along camera yaw & pitch
    const backX = Math.sin(viewYaw) * Math.cos(viewPitch);
    const backY = Math.sin(viewPitch);
    const backZ = Math.cos(viewYaw) * Math.cos(viewPitch);

    // Wall pull-in raycast so camera never clips inside buildings/terrain
    let safeDist = desiredDist;
    const camAnchor = new THREE.Vector3(anchorX, anchorY, anchorZ);
    const camBackDir = new THREE.Vector3(backX, backY, backZ).normalize();
    if (!isScoped) {
      for (const col of this.builtWorld.colliders) {
        if (col.isRamp) continue;
        const t = this.rayIntersectBox(camAnchor, camBackDir, col.minX, col.maxX, col.minY, col.maxY, col.minZ, col.maxZ);
        if (t !== null && t > 0.15 && t < safeDist) {
          safeDist = Math.max(0.45, t - 0.25);
        }
      }
    }

    this.cameraDist = isScoped
      ? safeDist
      : THREE.MathUtils.lerp(this.cameraDist, safeDist, 1 - Math.exp(-14 * dt));

    let camX = anchorX + camBackDir.x * this.cameraDist;
    let camY = anchorY + camBackDir.y * this.cameraDist;
    let camZ = anchorZ + camBackDir.z * this.cameraDist;

    const minCamY = this.terrainHeightAt(camX, camZ) + 0.4;
    if (camY < minCamY) camY = minCamY;

    // Apply decaying trauma camera shake (much steadier when scoped)
    const shakeScale = isScoped ? 0.03 : 0.16;
    const shake = this.cameraTrauma * this.cameraTrauma * shakeScale;
    if (shake > 0.001) {
      camX += (Math.random() - 0.5) * shake;
      camY += (Math.random() - 0.5) * shake;
    }

    this.worldCam.position.set(camX, camY, camZ);
    const lookX = anchorX - camBackDir.x * 16;
    const lookY = anchorY - camBackDir.y * 16;
    const lookZ = anchorZ - camBackDir.z * 16;
    this.worldCam.lookAt(lookX, lookY, lookZ);
    const targetRoll = isScoped || isAiming || vehSpec ? 0 : this.pSlide.active ? 0.046 : -this.pTurnLean * 0.06;
    this.pCamRoll = THREE.MathUtils.lerp(this.pCamRoll, targetRoll, 1 - Math.exp(-10 * dt));
    if (Math.abs(this.pCamRoll) > 0.0005) {
      this.worldCam.rotateZ(this.pCamRoll);
    }
    if (this.skyDome) {
      this.skyDome.position.copy(this.worldCam.position);
    }
  }

  private recordProgressionOnce(victory: boolean, aliveCount: number): void {
    if (this.progressionRecordedForMatch || this.activeGameMode === 'sandbox') return;
    this.progressionRecordedForMatch = true;
    const summary = computeMatchSummary({
      victory,
      placement: victory ? 1 : Math.max(2, aliveCount),
      totalPlayers: this.totalPlayers,
      eliminations: this.eliminations,
      matchTime: this.matchTime,
      damageDealt: this.damageDealt,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      headshots: this.headshots,
      chestsOpened: this.chestsOpened,
      structuresBuilt: this.structuresBuilt,
      materialsGathered: this.materialsGathered,
    });
    const current = loadProgression();
    const res = recordMatchProgression(current, {
      xpEarned: summary.xpEarned,
      eliminations: this.eliminations,
      damageDealt: this.damageDealt,
      structuresBuilt: this.structuresBuilt,
      chestsOpened: this.chestsOpened,
      victory,
      rebootsDone: this.rebootsDone,
    });
    saveProgression(res.state);
    this.battlePassSummary = {
      xpAdded: res.xpAdded,
      tierBefore: res.tierBefore,
      tierAfter: res.tierAfter,
      leveledUp: res.leveledUp,
    };
  }

  private finishMatch(victory: boolean, aliveCount: number): void {
    this.spectatingActive = false;
    this.recordProgressionOnce(victory, aliveCount);
    this.stopEmote();
    this.audio.setVehicleAudioState(false);
    this.clearGrapple(false);
    this.clearGrapple(true);
    this.emoteWheelOpen = false;
    this.screen = 'gameover';
    this.updateCameraAspects();
    this.victory = victory;
    this.placement = victory ? 1 : Math.max(2, aliveCount);
    this.deathBeamTimer = victory ? 0 : 2.05;
    this.victoryConfettiTimer = 0.05;
    document.body.dataset.state = 'gameover';
    if (this.pointerLocked) this.lastPointerLockExitAt = performance.now();
    document.exitPointerLock?.();
    this.pointerLocked = false;
    this.keys.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.touchInput = emptyTouchInputState();
    this.touchJumpQueued = false;
    this.touchCrouchQueued = false;
    this.touchFireQueued = false;
    this.touchAimToggle = false;
    this.playerRig.heldWeaponGroup.visible = false;
    this.p2Rig.heldWeaponGroup.visible = false;
    if (victory) {
      this.audio.setMusic('victory');
      this.audio.playElimination();
      this.spawnVictoryFireworks(this.px, this.py + 2.2, this.pz);
      if (this.twoPlayerMode && this.p2Alive) {
        this.spawnVictoryFireworks(this.p2x, this.p2y + 2.2, this.p2z);
      }
    } else {
      this.audio.setMusic('none');
      this.audio.playDefeat();
      this.audio.playDroneTeleport();
    }
    this.emitHudNow();
  }

  private computeInteractPrompt(): string | null {
    if (this.screen !== 'playing' || this.p1Downed || this.spectatingActive) return null;
    const eKey = formatKeyCodeLabel(this.keybind('interact'));
    if (this.isOnlineDuos()) {
      const partner = this.getOnlineDuoPartner();
      if (partner && !partner.alive && partner.rebootCardActive) {
        const nearVan = this.rebootVans.find((rv) => Math.hypot(rv.x - this.px, rv.z - this.pz) <= REBOOT_VAN_RANGE);
        if (nearVan) {
          return `Hold [${eKey}] Reboot ${partner.name} (${Math.round(this.onlineRebootHold * 10) / 10}s / ${REBOOT_VAN_HOLD_SECONDS.toFixed(0)}s)`;
        }
      }
      if (partner && partner.alive && partner.downed) {
        if (Math.hypot(this.px - partner.x, this.pz - partner.z) <= DUO_REVIVE_RANGE && Math.abs(this.py - partner.y) <= 2.8) {
          return `Hold [${eKey}] Revive ${partner.name}`;
        }
      }
    }
    if (this.twoPlayerMode && this.activeGameMode !== 'arena_1v1' && !this.p2Alive && this.p2RebootCard?.active) {
      const nearVan = this.rebootVans.find((rv) => Math.hypot(rv.x - this.px, rv.z - this.pz) <= REBOOT_VAN_RANGE);
      if (nearVan) {
        return `Hold [${eKey}] Reboot Player 2 (${Math.round(this.p1RebootHold * 10) / 10}s / ${REBOOT_VAN_HOLD_SECONDS.toFixed(0)}s)`;
      }
    }
    if (this.twoPlayerMode && this.activeGameMode !== 'arena_1v1' && this.p2Alive && this.p2Downed) {
      if (Math.hypot(this.px - this.p2x, this.pz - this.p2z) <= DUO_REVIVE_RANGE && Math.abs(this.py - this.p2y) <= 2.6) {
        return `Hold [${eKey}] Revive Player 2`;
      }
    }
    if (this.vaultDoor && !this.vaultDoor.opened && Math.hypot(this.px - this.vaultDoor.x, this.pz - this.vaultDoor.z) <= 5.6) {
      return this.p1HasKeycard ? `[${eKey}] Unlock Mythic Vault` : `Vault Locked · Defeat Boss for Keycard`;
    }
    if (this.activeGameMode === 'arena_1v1') {
      const wallHit = this.raycastArenaWeaponWall(this.worldCam, 0, 0);
      if (wallHit) {
        return `Click / [${eKey}] Get ${wallHit.entry.label} (${wallHit.entry.rarity.toUpperCase()})`;
      }
      if (this.arena) {
        const rb = this.arena.resetButtonPos;
        const dReset = Math.hypot(this.px - rb.x, this.pz - rb.z);
        const dir = _v1;
        this.worldCam.getWorldDirection(dir);
        const aimReset = this.rayIntersectBox(this.worldCam.position, dir, rb.x - 0.95, rb.x + 0.95, rb.y - 0.45, rb.y + 0.45, rb.z - 0.55, rb.z + 0.55);
        if (dReset < 3.2 || (aimReset !== null && aimReset < 8)) {
          return `[${eKey}] / Shoot RESET BUILDS`;
        }
      }
    }
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(c.x - this.px, c.z - this.pz) < 3.4 && Math.abs(c.y - this.py) < 2.6) {
        return `Hold [${eKey}] Open Chest (${CHEST_HOLD_DURATION.toFixed(1)}s)`;
      }
    }
    for (const ll of this.llamas) {
      if (!ll.opened && Math.hypot(ll.x - this.px, ll.z - this.pz) < 3.6 && Math.abs(ll.y - this.py) < 2.6) {
        return `[${eKey}] Search Loot Llama`;
      }
    }
    for (const sd of this.supplyDrops) {
      if (sd.landed && !sd.opened && Math.hypot(sd.x - this.px, sd.z - this.pz) < 3.8) {
        return `[${eKey}] Open Supply Drop`;
      }
    }
    if (!this.activeVehicleId) {
      for (const v of this.vehicles) {
        if (this.p2ActiveVehicleId === v.id) continue;
        const enterR = v.kind === 'pickup' ? 4.4 : 3.6;
        if (Math.hypot(v.x - this.px, v.z - this.pz) < enterR && Math.abs(v.y - this.py) < 2.8) {
          return v.kind === 'pickup' ? `[${eKey}] Drive Pickup Truck` : `[${eKey}] Ride Old Motorcycle`;
        }
      }
    }
    for (const fg of this.forages) {
      if (!fg.collected && Math.hypot(fg.x - this.px, fg.z - this.pz) < 2.8 && Math.abs(fg.y - this.py) < 2.2) {
        return fg.kind === 'mushroom' ? `[${eKey}] Consume Shield Mushroom (+10)` : `[${eKey}] Eat Apple (+10 HP)`;
      }
    }
    for (const p of this.pickups) {
      if (!p.collected && p.item && Math.hypot(p.x - this.px, p.z - this.pz) < 3.2 && Math.abs(p.y - this.py) < 2.4) {
        const name =
          p.item.kind === 'weapon'
            ? WEAPON_DEFS[p.item.id as WeaponId].name
            : CONSUMABLE_DEFS[p.item.id as ConsumableId].name;
        return `[${eKey}] Pick Up ${name} (${p.item.rarity.toUpperCase()})`;
      }
    }
    return null;
  }

  private updateBossVaultAndFX(dt: number): void {
    // Animate Frostbite snowfall around active camera (skipped on mobile low/medium for battery & GPU savings)
    if (this.snowPoints && this.snowPoints.visible) {
      if (!this.renderBudget.snowFlakesEnabled) {
        this.snowPoints.visible = false;
      } else {
        this.snowPoints.position.set(this.px, Math.max(0, this.py - 18), this.pz);
        const posAttr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          let sy = posAttr.getY(i) - 5.2 * dt;
          let sx = posAttr.getX(i) + Math.sin(this.elapsed * 0.9 + i) * 0.8 * dt;
          if (sy < 0) sy = 65;
          if (sx > 70) sx = -70;
          if (sx < -70) sx = 70;
          posAttr.setXY(i, sx, sy);
        }
        posAttr.needsUpdate = true;
      }
    }

    // Expanding shockwave / boogie rings
    for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
      const r = this.shockwaveRings[i];
      r.age += dt;
      const p = Math.min(1, r.age / r.maxAge);
      r.mesh.scale.setScalar(0.5 + p * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.88;
      if (r.age >= r.maxAge) {
        this.worldScene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.shockwaveRings.splice(i, 1);
      }
    }
    // Expanding translucent 3D shockwave domes
    for (let i = this.shockwaveDomes.length - 1; i >= 0; i--) {
      const d = this.shockwaveDomes[i];
      d.age += dt;
      const p = Math.min(1, d.age / d.maxAge);
      const easeOut = 1 - (1 - p) * (1 - p);
      d.mesh.scale.setScalar(0.5 + easeOut * d.maxScale);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.44;
      if (d.age >= d.maxAge) {
        this.worldScene.remove(d.mesh);
        d.mesh.geometry.dispose();
        (d.mesh.material as THREE.Material).dispose();
        this.shockwaveDomes.splice(i, 1);
      }
    }

    // Spin floating Keycard & detect walk-over pickup
    if (this.vaultKeycardDrop && this.vaultKeycardDrop.active && !this.vaultKeycardDrop.collected) {
      const kc = this.vaultKeycardDrop;
      kc.mesh.rotation.y += dt * 2.1;
      if (this.pAlive && Math.hypot(this.px - kc.x, this.pz - kc.z) < 2.2) {
        kc.collected = true;
        kc.active = false;
        kc.mesh.visible = false;
        this.p1HasKeycard = true;
        this.audio.playPickup();
        this.showEventBanner('VAULT KEYCARD COLLECTED!');
      } else if (this.twoPlayerMode && this.p2Alive && Math.hypot(this.p2x - kc.x, this.p2z - kc.z) < 2.2) {
        kc.collected = true;
        kc.active = false;
        kc.mesh.visible = false;
        this.p2HasKeycard = true;
        this.audio.playPickup();
        this.showEventBanner('P2 COLLECTED VAULT KEYCARD!');
      }
    }

    // Slide Vault Door open smoothly + interact check
    if (this.vaultDoor) {
      const vd = this.vaultDoor;
      if (!vd.opened && this.screen === 'playing') {
        const p1Near = this.pAlive && Math.hypot(this.px - vd.x, this.pz - vd.z) <= 5.6;
        const p2Near = this.twoPlayerMode && this.p2Alive && Math.hypot(this.p2x - vd.x, this.p2z - vd.z) <= 5.6;
        const p1Press =
          this.keys.has(this.keybind('interact')) ||
          (this.p1GamepadSnap.connected && this.p1GamepadSnap.interactJust) ||
          this.touchInput.interactHeld;
        const p2Press = this.keys.has('Period') || this.p2GamepadSnap.interactJust;
        if ((p1Near && this.p1HasKeycard && p1Press) || (p2Near && this.p2HasKeycard && p2Press)) {
          this.openVaultDoor();
        }
      }
      if (vd.opened && vd.openAnim < 1) {
        vd.openAnim = Math.min(1, vd.openAnim + dt * 1.4);
        vd.doorMesh.position.y = 2.05 + vd.openAnim * 4.2;
      }
    }
  }

  private computeP2InteractPrompt(): string | null {
    if (this.screen !== 'playing' || !this.twoPlayerMode || !this.p2Alive || this.p2Downed) return null;
    const p2Key = this.p2GamepadSnap.connected ? 'X' : '.';
    if (this.activeGameMode !== 'arena_1v1' && this.pAlive && this.p1Downed) {
      if (Math.hypot(this.px - this.p2x, this.pz - this.p2z) <= DUO_REVIVE_RANGE && Math.abs(this.py - this.p2y) <= 2.6) {
        return `Hold [${p2Key}] Revive Player 1`;
      }
    }
    if (this.activeGameMode === 'arena_1v1') {
      const wallHit = this.raycastArenaWeaponWall(this.p2Cam, 0, 0);
      if (wallHit) {
        return `[${p2Key}] Get ${wallHit.entry.label} (${wallHit.entry.rarity.toUpperCase()})`;
      }
    }
    for (const c of this.chests) {
      if (!c.opened && Math.hypot(c.x - this.p2x, c.z - this.p2z) < 3.4 && Math.abs(c.y - this.p2y) < 2.6) {
        return `Hold [${p2Key}] Open Chest (${CHEST_HOLD_DURATION.toFixed(1)}s)`;
      }
    }
    for (const ll of this.llamas) {
      if (!ll.opened && Math.hypot(ll.x - this.p2x, ll.z - this.p2z) < 3.6 && Math.abs(ll.y - this.p2y) < 2.6) {
        return `[${p2Key}] Search Loot Llama`;
      }
    }
    for (const sd of this.supplyDrops) {
      if (sd.landed && !sd.opened && Math.hypot(sd.x - this.p2x, sd.z - this.p2z) < 3.8) {
        return `[${p2Key}] Open Supply Drop`;
      }
    }
    if (!this.p2ActiveVehicleId) {
      for (const v of this.vehicles) {
        if (this.activeVehicleId === v.id) continue;
        const enterR = v.kind === 'pickup' ? 4.4 : 3.6;
        if (Math.hypot(v.x - this.p2x, v.z - this.p2z) < enterR && Math.abs(v.y - this.p2y) < 2.8) {
          return v.kind === 'pickup' ? `[${p2Key}] Drive Pickup Truck` : `[${p2Key}] Ride Old Motorcycle`;
        }
      }
    }
    for (const fg of this.forages) {
      if (!fg.collected && Math.hypot(fg.x - this.p2x, fg.z - this.p2z) < 2.8 && Math.abs(fg.y - this.p2y) < 2.2) {
        return fg.kind === 'mushroom' ? `[${p2Key}] Consume Shield Mushroom` : `[${p2Key}] Eat Apple`;
      }
    }
    for (const p of this.pickups) {
      if (!p.collected && p.item && Math.hypot(p.x - this.p2x, p.z - this.p2z) < 3.2 && Math.abs(p.y - this.p2y) < 2.4) {
        const name =
          p.item.kind === 'weapon'
            ? WEAPON_DEFS[p.item.id as WeaponId].name
            : CONSUMABLE_DEFS[p.item.id as ConsumableId].name;
        return `[${p2Key}] Pick Up ${name} (${p.item.rarity.toUpperCase()})`;
      }
    }
    return null;
  }

  private throttleHudEmit(dt: number): void {
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= this.renderBudget.hudEmitInterval) {
      this.hudEmitAccum = 0;
      this.emitHudNow();
    }
  }

  private buildExtraPlayerHud(ep: (typeof this.extraPlayers)[number]): ExtraPlayerHUD {
    const cons = ep.slots[ep.activeSlot];
    const consName = cons && cons.kind === 'consumable' ? CONSUMABLE_DEFS[cons.id as ConsumableId].name : '';
    const yawDeg = (((-THREE.MathUtils.radToDeg(ep.yaw) % 360) + 360) % 360);
    return {
      health: Math.round(ep.health),
      maxHealth: ep.maxHealth,
      shield: Math.round(ep.shield),
      maxShield: ep.maxShield,
      alive: ep.alive,
      downed: ep.downed,
      bleedOut: ep.bleedOut,
      reviveProgress: ep.reviveProgress,
      gamepadConnected: ep.gamepadSnap.connected,
      controllerLabel: ep.gamepadSnap.connected ? ep.gamepadSnap.label : null,
      x: ep.x,
      z: ep.z,
      yawDeg,
      eliminations: ep.eliminations,
      slots: ep.slots.map((s) => (s ? { ...s } : null)),
      activeSlot: ep.activeSlot,
      ammo: { ...ep.ammo },
      materials: { ...ep.materials },
      buildMode: ep.buildMode,
      selectedBuildPiece: ep.selectedBuildPiece,
      selectedMaterial: ep.selectedMaterial,
      isReloading: ep.isReloading,
      reloadProgress: ep.isReloading ? 1 - ep.reloadTimer / ep.reloadTotal : 0,
      isUsingConsumable: ep.isUsingConsumable,
      consumableProgress: ep.isUsingConsumable ? 1 - ep.consumableTimer / ep.consumableTotal : 0,
      consumableName: consName,
      isScoped: this.isExtraPlayerScopedNow(ep),
      vehicle: null,
      inStorm: this.screen === 'playing' && ep.alive && isInsideStorm(ep.x, ep.z, this.storm),
      isGliding: ep.isGliding,
      isSkydiving: ep.dropping && !ep.isGliding,
      altitude: Math.max(0, Math.round(ep.y - Math.max(WATER_LEVEL, this.terrainHeightAt(ep.x, ep.z)))),
      currentPOI: this.activeGameMode === 'arena_1v1' ? '1v1 Arena' : getNearestPOI(ep.x, ep.z, this.activeMapId),
      hitmarkerTimer: ep.hitmarkerTimer,
      hitmarkerHeadshot: ep.hitmarkerHeadshot,
      damageFlashTimer: ep.damageFlashTimer,
      interactPrompt: null,
      interactHoldProgress: 0,
      interactHoldDuration: CHEST_HOLD_DURATION,
      interactHoldLabel: null,
      rocketRiding: false,
      boogieTimer: ep.boogieTimer,
      activeEmoteName: ep.activeEmote ? (EMOTES.find((e) => e.id === ep.activeEmote)?.name ?? null) : null,
      respawnIn: ep.respawnTimer > 0 ? ep.respawnTimer : undefined,
    };
  }

  private emitHudNow(): void {
    const aliveBots = this.bots.filter((b) => b.alive).length;
    let aliveRemote = 0;
    for (const peer of this.remotePeers.values()) {
      if (peer.alive) aliveRemote += 1;
    }
    const splitCount = this.getEffectiveSplitCount();
    const ep3 = this.extraPlayers.find((p) => p.slotNum === 3);
    const ep4 = this.extraPlayers.find((p) => p.slotNum === 4);
    const extraAlive = this.extraPlayers.filter((ep) => ep.slotNum <= splitCount && ep.alive).length;
    const playersAlive =
      aliveBots + aliveRemote + (this.pAlive ? 1 : 0) + (this.twoPlayerMode && this.p2Alive ? 1 : 0) + extraAlive;

    // Project weak point to screen %
    let wpX = 50;
    let wpY = 50;
    let wpActive = this.weakPoint.active;
    if (wpActive) {
      _v1.set(this.weakPoint.x, this.weakPoint.y, this.weakPoint.z).project(this.worldCam);
      if (_v1.z >= -1 && _v1.z <= 1) {
        wpX = (_v1.x * 0.5 + 0.5) * 100;
        wpY = (-_v1.y * 0.5 + 0.5) * 100;
      } else {
        wpActive = false;
      }
    }

    const activeCons = this.slots[this.activeSlot];
    const consName =
      activeCons && activeCons.kind === 'consumable'
        ? CONSUMABLE_DEFS[activeCons.id as ConsumableId].name
        : '';

    const p2ActiveCons = this.p2Slots[this.p2ActiveSlot];
    const p2ConsName =
      p2ActiveCons && p2ActiveCons.kind === 'consumable'
        ? CONSUMABLE_DEFS[p2ActiveCons.id as ConsumableId].name
        : '';

    const occupiedCheck = this.buildMode
      ? snapToBuildGrid(this.px, this.py, this.pz, this.pYaw, this.selectedBuildPiece, this.terrainHeightFn)
      : null;
    const canPlaceBuild =
      occupiedCheck !== null &&
      !this.placedStructures.some((s) => s.key === occupiedCheck.key) &&
      canAffordBuild(this.materials, this.selectedMaterial);

    const yawDeg = (((-THREE.MathUtils.radToDeg(this.pYaw) % 360) + 360) % 360);
    const p2YawDeg = (((-THREE.MathUtils.radToDeg(this.p2Yaw) % 360) + 360) % 360);
    const extraElims = this.extraPlayers.reduce((acc, ep) => acc + (ep.slotNum <= splitCount ? ep.eliminations : 0), 0);
    const summary = computeMatchSummary({
      victory: this.victory,
      placement: this.placement,
      totalPlayers: this.totalPlayers,
      eliminations: this.eliminations + this.p2Eliminations + extraElims,
      matchTime: this.matchTime,
      damageDealt: this.damageDealt,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      headshots: this.headshots,
      chestsOpened: this.chestsOpened,
      structuresBuilt: this.structuresBuilt,
      materialsGathered: this.materialsGathered,
    });

    this.onHudUpdate({
      screen: this.screen,
      gameMode: this.activeGameMode,
      health: Math.round(this.pHealth),
      maxHealth: this.pMaxHealth,
      shield: Math.round(this.pShield),
      maxShield: this.pMaxShield,
      playersAlive,
      totalPlayers: this.totalPlayers,
      eliminations: this.eliminations,
      matchTime: this.matchTime,
      yawDeg,
      playerX: this.px,
      playerZ: this.pz,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      activeSlot: this.activeSlot,
      ammo: { ...this.ammo },
      materials: { ...this.materials },
      buildMode: this.buildMode,
      selectedBuildPiece: this.selectedBuildPiece,
      selectedMaterial: this.selectedMaterial,
      canPlaceBuild,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / this.reloadTotal : 0,
      isUsingConsumable: this.isUsingConsumable,
      consumableProgress: this.isUsingConsumable ? 1 - this.consumableTimer / this.consumableTotal : 0,
      consumableName: consName,
      isAiming:
        (this.mouseRight ||
          (this.p1GamepadSnap.connected && this.p1GamepadSnap.aimHeld) ||
          this.touchInput.aimHeld ||
          this.touchAimToggle) &&
        !this.buildMode,
      isScoped: this.isScopedNow(),
      inStorm: this.screen === 'playing' && isInsideStorm(this.px, this.pz, this.storm),
      stormPhase: this.storm ? this.storm.phaseIndex + 1 : 1,
      stormShrinking: this.storm ? this.storm.isShrinking : false,
      stormTimer: this.storm ? Math.max(0, Math.ceil(this.storm.timer)) : 0,
      stormX: this.storm ? this.storm.currentX : 0,
      stormZ: this.storm ? this.storm.currentZ : 0,
      stormRadius: this.storm ? this.storm.currentRadius : 540,
      stormTargetX: this.storm ? this.storm.targetX : 0,
      stormTargetZ: this.storm ? this.storm.targetZ : 0,
      stormTargetRadius: this.storm ? this.storm.targetRadius : 330,
      supplyDrops: this.supplyDrops.filter((s) => !s.opened).map((s) => ({ x: s.x, z: s.z, landed: s.landed })),
      llamas: this.llamas.filter((l) => !l.opened).map((l) => ({ x: l.x, z: l.z })),
      eventBannerText: this.eventBannerText,
      interactPrompt: this.computeInteractPrompt(),
      interactHoldProgress: this.chestHoldTargetId ? this.chestHoldProgress : 0,
      interactHoldDuration: CHEST_HOLD_DURATION,
      interactHoldLabel: this.chestHoldTargetId ? 'OPENING CHEST' : null,
      vehicle: (() => {
        const av = this.activeVehicleId ? this.vehicles.find((veh) => veh.id === this.activeVehicleId) : null;
        if (!av) return null;
        return {
          active: true,
          kind: av.kind,
          name: VEHICLE_SPECS[av.kind].name,
          speedKmh: Math.round(Math.abs(av.speed) * 3.6),
          boosting: av.boosting,
        };
      })(),
      mapId: this.activeMapId,
      currentPOI: this.activeGameMode === 'arena_1v1' ? '1v1 Arena' : getNearestPOI(this.px, this.pz, this.activeMapId),
      busCanJump: this.screen === 'bus' && this.p1OnBus,
      busProgress: this.busProgress,
      isGliding: this.isGliding,
      isSkydiving: (this.screen === 'dropping' || (this.screen === 'bus' && !this.p1OnBus)) && !this.isGliding,
      gliderUnlockIn:
        (this.screen === 'dropping' || (this.screen === 'bus' && !this.p1OnBus)) && !this.isGliding
          ? Math.max(0, Math.min(GLIDER_MIN_SKYDIVE_TIME - this.skydiveElapsed, this.py - Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz, this.activeMapId)) - GLIDER_UNLOCK_ALTITUDE > 0 ? GLIDER_MIN_SKYDIVE_TIME - this.skydiveElapsed : 0))
          : 0,
      altitude: Math.max(0, Math.round(this.py - Math.max(WATER_LEVEL, groundHeightAt(this.px, this.pz, this.activeMapId)))),
      hitmarkerTimer: this.hitmarkerTimer,
      hitmarkerHeadshot: this.hitmarkerHeadshot,
      hitmarkerShieldBreak: this.hitmarkerShieldBreak,
      hitmarkerElim: this.hitmarkerElim,
      damageFlashTimer: this.damageFlashTimer,
      damageDirections: this.damageDirections.map((d) => ({ ...d })),
      botDifficulty: this.settings.botDifficulty ?? 'sweat',
      rebootVans: this.rebootVans.map((rv) => ({ x: rv.x, z: rv.z })),
      p1RebootCard: this.p1RebootCard ? { x: this.p1RebootCard.x, z: this.p1RebootCard.z, active: this.p1RebootCard.active } : null,
      p2RebootCard: this.p2RebootCard ? { x: this.p2RebootCard.x, z: this.p2RebootCard.z, active: this.p2RebootCard.active } : null,
      stormGuide:
        this.storm && this.activeGameMode !== 'arena_1v1' && this.activeGameMode !== 'sandbox'
          ? computeStormGuidePoint(this.px, this.pz, this.storm.targetX, this.storm.targetZ, this.storm.targetRadius)
          : null,
      spectating: (() => {
        if (!this.spectatingActive) return null;
        const alive = this.bots.filter((b) => b.alive);
        const cur = alive.length > 0 ? alive[this.spectateIndex % alive.length] : null;
        return cur
          ? {
              active: true,
              targetName: cur.name,
              targetHp: Math.round(cur.health),
              targetShield: Math.round(cur.shield),
              targetIndex: this.spectateIndex % alive.length,
              targetCount: alive.length,
            }
          : null;
      })(),
      teamScore:
        this.activeGameMode === 'team_rumble'
          ? {
              blue: this.teamBlueScore,
              red: this.teamRedScore,
              goal: TEAM_RUMBLE_GOAL,
              playerTeam: 'blue',
              respawnIn: this.pRespawnTimer > 0 ? this.pRespawnTimer : undefined,
            }
          : null,
      gunGame:
        this.activeGameMode === 'gun_game'
          ? {
              level: Math.min(GUN_GAME_LADDER.length, this.gunGameLevel + 1),
              maxLevel: GUN_GAME_LADDER.length,
              currentWeaponName: WEAPON_DEFS[GUN_GAME_LADDER[Math.min(GUN_GAME_LADDER.length - 1, this.gunGameLevel)]].name,
              nextWeaponName:
                this.gunGameLevel + 1 < GUN_GAME_LADDER.length
                  ? WEAPON_DEFS[GUN_GAME_LADDER[this.gunGameLevel + 1]].name
                  : null,
              leaderLevel: Math.max(
                this.gunGameLevel + 1,
                ...this.bots.map((b) => (b.gunGameLevel ?? 0) + 1)
              ),
            }
          : null,
      sandboxBotCount: this.activeGameMode === 'sandbox' ? this.bots.filter((b) => b.alive).length : 0,
      battlePassSummary: this.battlePassSummary,
      editPrompt: this.editPrompt,
      autoMatNotice: this.autoMatNotice,
      killBannerText: this.killBannerText,
      killFeed: [...this.killFeed],
      damageNumbers: this.damageNumbers.map((d) => ({ ...d })),
      placement: this.placement,
      victory: this.victory,
      deathBeamingOut: !this.victory && this.screen === 'gameover' && this.deathBeamTimer > 0,
      eliminatedBy: this.eliminatedBy,
      damageDealt: this.damageDealt,
      accuracyPct: summary.accuracyPct,
      headshots: this.headshots,
      structuresBuilt: this.structuresBuilt,
      chestsOpened: this.chestsOpened,
      materialsGathered: this.materialsGathered,
      xpEarned: summary.xpEarned,
      rankGrade: summary.rankGrade,
      pointerLocked: this.pointerLocked,
      weakPointActive: wpActive,
      weakPointScreenX: wpX,
      weakPointScreenY: wpY,
      targetDurability: this.targetDurability,
      emoteWheelOpen: this.emoteWheelOpen,
      activeEmote: this.activeEmote,
      activeEmoteName: this.activeEmote ? (EMOTES.find((e) => e.id === this.activeEmote)?.name ?? null) : null,
      boogieTimer: this.pBoogieTimer,
      rocketRiding: !!this.pRidingRocketId,
      twoPlayer: this.twoPlayerMode,
      splitPlayerCount: splitCount,
      connectedControllers: this.connectedControllers,
      p1GamepadConnected: this.p1GamepadSnap.connected,
      p1ControllerLabel: this.p1GamepadSnap.connected ? this.p1GamepadSnap.label : null,
      duosMode: (this.twoPlayerMode || this.isOnlineDuos()) && this.activeGameMode !== 'arena_1v1',
      p1Downed: this.p1Downed,
      p1BleedOut: this.p1BleedOut,
      p1ReviveProgress: this.p1Downed
        ? this.p1ReviveProgress
        : this.isOnlineDuos()
          ? this.onlineReviveProgress
          : this.p2ReviveProgress,
      hasVaultKeycard: this.p1HasKeycard,
      vaultPos: this.vaultDoor ? { x: this.vaultDoor.x, z: this.vaultDoor.z, opened: this.vaultDoor.opened } : null,
      bossInfo: (() => {
        if (!this.bossBotId) return null;
        const b = this.bots.find((x) => x.id === this.bossBotId);
        if (!b) return null;
        return {
          name: b.name,
          hp: Math.round(b.health),
          maxHp: b.maxHealth,
          shield: Math.round(b.shield),
          maxShield: b.maxShield,
          x: b.x,
          z: b.z,
          alive: b.alive,
        };
      })(),
      p2: this.twoPlayerMode
        ? {
            health: Math.round(this.p2Health),
            maxHealth: this.p2MaxHealth,
            shield: Math.round(this.p2Shield),
            maxShield: this.p2MaxShield,
            alive: this.p2Alive,
            downed: this.p2Downed,
            bleedOut: this.p2BleedOut,
            reviveProgress: this.p2Downed ? this.p2ReviveProgress : this.p1ReviveProgress,
            gamepadConnected: this.p2GamepadSnap.connected,
            controllerLabel: this.p2GamepadSnap.connected ? this.p2GamepadSnap.label : null,
            x: this.p2x,
            z: this.p2z,
            yawDeg: p2YawDeg,
            eliminations: this.p2Eliminations,
            slots: this.p2Slots.map((s) => (s ? { ...s } : null)),
            activeSlot: this.p2ActiveSlot,
            ammo: { ...this.p2Ammo },
            materials: { ...this.p2Materials },
            buildMode: this.p2BuildMode,
            selectedBuildPiece: this.p2SelectedBuildPiece,
            selectedMaterial: this.p2SelectedMaterial,
            isReloading: this.p2IsReloading,
            reloadProgress: this.p2IsReloading ? 1 - this.p2ReloadTimer / this.p2ReloadTotal : 0,
            isUsingConsumable: this.p2IsUsingConsumable,
            consumableProgress: this.p2IsUsingConsumable ? 1 - this.p2ConsumableTimer / this.p2ConsumableTotal : 0,
            consumableName: p2ConsName,
            isScoped: this.isP2ScopedNow(),
            vehicle: (() => {
              const av = this.p2ActiveVehicleId ? this.vehicles.find((veh) => veh.id === this.p2ActiveVehicleId) : null;
              if (!av) return null;
              return {
                active: true,
                kind: av.kind,
                name: VEHICLE_SPECS[av.kind].name,
                speedKmh: Math.round(Math.abs(av.speed) * 3.6),
                boosting: av.boosting,
              };
            })(),
            inStorm: this.screen === 'playing' && this.p2Alive && isInsideStorm(this.p2x, this.p2z, this.storm),
            isGliding: this.p2IsGliding,
            isSkydiving: this.p2Dropping && !this.p2IsGliding,
            altitude: Math.max(0, Math.round(this.p2y - Math.max(WATER_LEVEL, this.terrainHeightAt(this.p2x, this.p2z)))),
            currentPOI: this.activeGameMode === 'arena_1v1' ? '1v1 Arena' : getNearestPOI(this.p2x, this.p2z, this.activeMapId),
            hitmarkerTimer: this.p2HitmarkerTimer,
            hitmarkerHeadshot: this.p2HitmarkerHeadshot,
            damageFlashTimer: this.p2DamageFlashTimer,
            interactPrompt: this.computeP2InteractPrompt(),
            interactHoldProgress: this.p2ChestHoldTargetId ? this.p2ChestHoldProgress : 0,
            interactHoldDuration: CHEST_HOLD_DURATION,
            interactHoldLabel: this.p2ChestHoldTargetId ? 'OPENING CHEST' : null,
            rocketRiding: !!this.p2RidingRocketId,
            boogieTimer: this.p2BoogieTimer,
            activeEmoteName: this.p2ActiveEmote ? (EMOTES.find((e) => e.id === this.p2ActiveEmote)?.name ?? null) : null,
          }
        : undefined,
      p3: splitCount >= 3 && ep3 ? this.buildExtraPlayerHud(ep3) : undefined,
      p4: splitCount >= 4 && ep4 ? this.buildExtraPlayerHud(ep4) : undefined,
      stamina: Math.round(this.pStamina),
      maxStamina: STAMINA_MAX,
      isSprinting: this.pIsTacticalSprinting,
      sprintExhausted: this.pSprintExhausted,
      isSliding: this.pSlide.active,
      isMantling: !!this.pMantle,
      touchAutoShooting: this.touchActive && this.touchAutoShooting,
      onlineDuos: (() => {
        if (!this.isOnlineDuos()) return null;
        const partner = this.getOnlineDuoPartner();
        if (!partner) return null;
        return {
          active: true,
          myTeamId: netClient.getMyTeamId(),
          partnerId: partner.id,
          partnerName: partner.name,
          partnerPlatform: partner.platform ?? 'desktop',
          partnerHp: Math.round(partner.health),
          partnerShield: Math.round(partner.shield),
          partnerAlive: partner.alive,
          partnerDowned: !!partner.downed,
          partnerBleedOut: partner.bleedOut ?? 0,
          partnerDistanceM: Math.round(Math.hypot(partner.x - this.px, partner.z - this.pz)),
          partnerX: partner.x,
          partnerZ: partner.z,
          partnerReviveProgress: partner.reviveProgress ?? this.onlineReviveProgress,
          partnerRebootCardActive: !!partner.rebootCardActive,
        };
      })(),
      fps: this.currentFps,
    });
  }

  private clearRemotePeers(): void {
    for (const peer of this.remotePeers.values()) {
      this.worldScene.remove(peer.rig.root);
      this.worldScene.remove(peer.labelSprite);
      peer.labelSprite.material.map?.dispose();
      peer.labelSprite.material.dispose();
    }
    this.remotePeers.clear();
  }

  private makePeerLabelSprite(name: string, isTeammate = false, platform: ClientPlatform = 'desktop'): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 48;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = isTeammate ? 'rgba(6, 78, 59, 0.90)' : 'rgba(8, 22, 51, 0.85)';
      ctx.fillRect(6, 6, 244, 36);
      ctx.strokeStyle = isTeammate ? '#4ade80' : '#38e4ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, 244, 36);
      ctx.font = 'bold 19px monospace';
      ctx.fillStyle = isTeammate ? '#86efac' : '#facc15';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const platTag = platform === 'mobile' ? 'MOB' : 'PC';
      const prefix = isTeammate ? 'MATE ' : '';
      ctx.fillText(`${prefix}${name.slice(0, 11).toUpperCase()} [${platTag}]`, 128, 25);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(3.4, 0.65, 1);
    sp.renderOrder = 999;
    return sp;
  }

  private handleRemotePeerState(playerId: string, displayName: string, state: SyncedPlayerState): void {
    if (this.screen === 'title') return;
    // Remove AI duel bot when a real player joins an online 1v1 arena
    if (this.activeGameMode === 'arena_1v1' && this.bots.length > 0) {
      for (const b of this.bots) this.worldScene.remove(b.rig.root);
      this.bots = [];
    }
    let peer = this.remotePeers.get(playerId);
    const skinId: SkinId = SKINS.some((s) => s.id === state.skinId) ? state.skinId : 'jonesy';
    const pickaxeStyle: PickaxeStyleId = state.pickaxeStyle ?? 'default';
    const gliderStyle: GliderStyleId = state.gliderStyle ?? 'default';
    if (!peer) {
      const rig = createCharacterRig(skinId, this.textures);
      rig.root.position.set(state.x, state.y, state.z);
      rig.root.visible = state.alive;
      rig.updateGlider(gliderStyle);
      const isMate = this.isOnlineDuos() && (isFriendlyOnlineTarget('island_duos', netClient.getMyTeamId(), state.teamId) || netClient.isTeammate(playerId));
      const peerPlatform: ClientPlatform = state.platform === 'mobile' ? 'mobile' : 'desktop';
      const labelSprite = this.makePeerLabelSprite(displayName, isMate, peerPlatform);
      labelSprite.position.set(state.x, state.y + 2.45, state.z);
      this.worldScene.add(rig.root);
      this.worldScene.add(labelSprite);
      if (state.weaponId) {
        rig.heldWeaponGroup.add(
          createWeaponModel(state.weaponId, state.rarity || 'common', state.weaponId === 'pickaxe' ? pickaxeStyle : 'default')
        );
      }
      peer = {
        id: playerId,
        name: displayName,
        skinId,
        pickaxeStyle,
        gliderStyle,
        rig,
        labelSprite,
        x: state.x,
        y: state.y,
        z: state.z,
        targetX: state.x,
        targetY: state.y,
        targetZ: state.z,
        yaw: state.yaw,
        targetYaw: state.yaw,
        animState: state.animState || 'idle',
        weaponId: state.weaponId,
        rarity: state.rarity || 'common',
        emoteId: state.emoteId,
        alive: state.alive,
        health: state.health,
        shield: state.shield,
        teamId: state.teamId,
        platform: peerPlatform,
        downed: !!state.downed,
        bleedOut: state.bleedOut ?? 0,
        reviveProgress: state.reviveProgress ?? 0,
        rebootCardActive: !!state.rebootCardActive,
        lastSeen: this.elapsed,
      };
      this.remotePeers.set(playerId, peer);
    } else {
      peer.targetX = state.x;
      peer.targetY = state.y;
      peer.targetZ = state.z;
      peer.targetYaw = state.yaw;
      peer.animState = state.animState || 'idle';
      peer.emoteId = state.emoteId;
      peer.alive = state.alive;
      peer.health = state.health;
      peer.shield = state.shield;
      peer.teamId = state.teamId ?? peer.teamId;
      if (state.platform) peer.platform = state.platform;
      peer.downed = !!state.downed;
      peer.bleedOut = state.bleedOut ?? 0;
      peer.reviveProgress = state.reviveProgress ?? 0;
      peer.rebootCardActive = !!state.rebootCardActive;
      peer.lastSeen = this.elapsed;
      if (peer.gliderStyle !== gliderStyle) {
        peer.gliderStyle = gliderStyle;
        peer.rig.updateGlider(gliderStyle);
      }
      if (
        peer.weaponId !== state.weaponId ||
        peer.rarity !== (state.rarity || 'common') ||
        peer.pickaxeStyle !== pickaxeStyle
      ) {
        peer.weaponId = state.weaponId;
        peer.rarity = state.rarity || 'common';
        peer.pickaxeStyle = pickaxeStyle;
        while (peer.rig.heldWeaponGroup.children.length > 0) {
          peer.rig.heldWeaponGroup.remove(peer.rig.heldWeaponGroup.children[0]);
        }
        if (peer.weaponId) {
          peer.rig.heldWeaponGroup.add(
            createWeaponModel(peer.weaponId, peer.rarity, peer.weaponId === 'pickaxe' ? pickaxeStyle : 'default')
          );
        }
      }
    }
  }

  private handleRemotePeerFire(payload: SyncedFireEvent): void {
    const start = new THREE.Vector3(payload.originX, payload.originY, payload.originZ);
    const end = new THREE.Vector3(payload.endX, payload.endY, payload.endZ);
    const tracerGeo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const tracerMat = new THREE.LineBasicMaterial({ color: 0x38e4ff, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(tracerGeo, tracerMat);
    this.worldScene.add(line);
    this.tracers.push({ line, age: 0 });
    this.spawnParticles(end.x, end.y, end.z, 0x38e4ff, 3);
    this.audio.playGunshot(payload.weaponId, 0.55);
  }

  private handleRemotePeerBuild(place: BuildPlacement, material: MaterialType, editState: BuildEditState = 'solid'): void {
    this.placeStructure(place, material, 'remote', true, editState);
  }

  private sendLocalNetState(dt: number): void {
    if (!netClient.getSnapshot().currentRoom) return;
    if (this.screen !== 'playing' && this.screen !== 'dropping') return;
    this.netSyncAccum += dt;
    if (this.netSyncAccum < this.renderBudget.netSendInterval) return;
    this.netSyncAccum = 0;
    const speed = Math.hypot(this.pvx, this.pvz);
    const animState: CharacterAnimState = this.p1Downed
      ? 'crouch'
      : this.activeEmote
        ? 'emote'
        : !this.pGrounded
          ? this.isGliding
            ? 'fall'
            : 'jump'
          : speed > 0.6
            ? 'run'
            : 'idle';
    const active = this.slots[this.activeSlot];
    const weaponId = active?.kind === 'weapon' ? (active.id as WeaponId) : null;
    netClient.sendPlayerState({
      x: this.px,
      y: this.py,
      z: this.pz,
      yaw: this.pYaw,
      pitch: this.pPitch,
      animState,
      health: Math.round(this.pHealth),
      shield: Math.round(this.pShield),
      alive: this.pAlive,
      weaponId,
      rarity: active?.rarity ?? 'common',
      skinId: this.settings.selectedSkin,
      pickaxeStyle: this.settings.selectedPickaxe ?? 'default',
      gliderStyle: this.settings.selectedGlider ?? 'default',
      emoteId: this.activeEmote,
      teamId: netClient.getMyTeamId() || undefined,
      platform: this.isMobilePort ? 'mobile' : 'desktop',
      downed: this.p1Downed,
      bleedOut: this.p1BleedOut,
      reviveProgress: this.p1Downed ? this.p1ReviveProgress : this.onlineReviveProgress,
      rebootCardActive: !!this.p1RebootCard?.active,
    });
  }

  private updateRemotePeers(dt: number): void {
    const lerp = Math.min(1, dt * 14);
    for (const [id, peer] of this.remotePeers.entries()) {
      if (this.elapsed - peer.lastSeen > 12) {
        this.worldScene.remove(peer.rig.root);
        this.worldScene.remove(peer.labelSprite);
        peer.labelSprite.material.map?.dispose();
        peer.labelSprite.material.dispose();
        this.remotePeers.delete(id);
        continue;
      }
      peer.x += (peer.targetX - peer.x) * lerp;
      peer.y += (peer.targetY - peer.y) * lerp;
      peer.z += (peer.targetZ - peer.z) * lerp;
      let dYaw = peer.targetYaw - peer.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      peer.yaw += dYaw * lerp;
      peer.rig.root.position.set(peer.x, peer.y, peer.z);
      peer.rig.root.rotation.y = peer.yaw + Math.PI;
      peer.rig.root.visible = peer.alive;
      peer.rig.glider.visible = peer.alive && peer.animState === 'fall' && peer.y > this.terrainHeightAt(peer.x, peer.z) + 4;
      peer.labelSprite.position.set(peer.x, peer.y + 2.45, peer.z);
      peer.labelSprite.visible = peer.alive;
      if (peer.alive) {
        animateCharacterRig(peer.rig, peer.animState, this.elapsed, 0, false, false, peer.emoteId, dt);
      }
    }
  }

  public dispose(): void {
    this.destroyed = true;
    netClient.onPeerState = undefined;
    netClient.onPeerFire = undefined;
    netClient.onPeerHit = undefined;
    netClient.onPeerRevive = undefined;
    netClient.onPeerReboot = undefined;
    netClient.onPeerBuild = undefined;
    netClient.onPeerBuildEdit = undefined;
    netClient.onPeerBuildDestroy = undefined;
    netClient.onBuildsSnapshot = undefined;
    netClient.onBuildsReset = undefined;
    netClient.onPeerKill = undefined;
    netClient.onPeerLeft = undefined;
    this.clearRemotePeers();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clearGrapple(false);
    this.clearGrapple(true);
    this.audio.setVehicleAudioState(false);
    this.unbindInputListeners();
    this.audio.dispose();
    this.builtWorld?.dispose();
    this.arena?.dispose();
    this.textures?.dispose();
    this.renderTarget?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
