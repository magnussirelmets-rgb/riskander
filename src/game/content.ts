import type { GamePhase, MarketCondition, ProjectState, RegionId, RoleId } from "./types";

export const PARODY_NOTICE =
  "RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.";

export type RegionDefinition = {
  readonly id: RegionId;
  readonly name: string;
  readonly contractorModifier: number;
  readonly startingTrust: number;
};

export type RoleDefinition = {
  readonly id: RoleId;
  readonly name: string;
  readonly creditModifier: number;
};

export type ProjectDefinition = {
  readonly id: string;
  readonly regionId: RegionId;
  readonly name: string;
  readonly requiredRoleIds: readonly RoleId[];
};

export const REGIONS: readonly RegionDefinition[] = [
  { id: "west", name: "Lääs", contractorModifier: 1, startingTrust: 50 },
  { id: "north", name: "Põhi", contractorModifier: 0, startingTrust: 50 },
  { id: "south", name: "Lõuna", contractorModifier: -1, startingTrust: 50 },
  { id: "east", name: "Ida", contractorModifier: 0, startingTrust: 50 },
];

export const ROLES: readonly RoleDefinition[] = [
  { id: "ventilation", name: "Ventilatsioonitöövõtja", creditModifier: 10 },
  { id: "pipes", name: "Torutöövõtja", creditModifier: 5 },
  { id: "automation", name: "Automaatikatöövõtja", creditModifier: 0 },
  { id: "supplier", name: "Seadmetarnija", creditModifier: -5 },
];

export const PROJECTS: readonly ProjectDefinition[] = [
  {
    id: "glass-office",
    regionId: "west",
    name: "Klaasmaja",
    requiredRoleIds: ["ventilation"],
  },
  {
    id: "district-pump",
    regionId: "north",
    name: "Pumplasõlm",
    requiredRoleIds: ["pipes"],
  },
  {
    id: "signal-hub",
    regionId: "south",
    name: "Signaalikeskus",
    requiredRoleIds: ["automation"],
  },
  {
    id: "warehouse-supply",
    regionId: "east",
    name: "Laokeskus",
    requiredRoleIds: ["supplier"],
  },
];

export type PhaseContent = {
  readonly code: string;
  readonly title: string;
  readonly instruction: string;
  readonly physicalInstruction: string;
};

export const PHASE_CONTENT: Record<GamePhase, PhaseContent> = {
  "turn-start": {
    code: "K-01",
    title: "Anna käik üle",
    instruction: "Kontrolli aktiivne mängija ja alusta uut protsessiringi.",
    physicalInstruction: "Anna projektijuhi telefonimärk aktiivsele mängijale.",
  },
  move: {
    code: "K-02",
    title: "Liigu protsessirajal",
    instruction: "Sisesta füüsilise liikumistäringu tulemus.",
    physicalInstruction: "Veereta liikumistäringut ja liiguta oma nuppu sama arv ruute.",
  },
  event: {
    code: "K-03",
    title: "Lahenda protsessisündmus",
    instruction: "Ava uus objekt või proovi peatunud töövõtja veel üheks päevaks platsile tuua.",
    physicalInstruction: "Tõmba laualt sündmusele vastav objektikaart või liiguta lubadusemarkereid.",
  },
  "criticality-roll": {
    code: "K-04",
    title: "Tõesta makse kriitilisus",
    instruction: "Sisesta sinise võimaluse ja punase riski täringu füüsilised tulemused.",
    physicalInstruction: "Võta projektijuhi telefonimärk.",
  },
  "payment-window": {
    code: "K-05",
    title: "Suuna üks makse",
    instruction: "Vali üks arve või aktiivse objekti ettemaks. Tavavoorus jätkub raha ühele kohustusele.",
    physicalInstruction: "Liiguta maksemarker valitud arvele või objekti ettemaksu väljale.",
  },
  "happy-ending-roll": {
    code: "S-06",
    title: "Õnneliku lõpu veeretus",
    instruction: "Veereta ühe täringuga, kas objekt saab uue küsimuse, kinnitusringi, osalise makse või Õnneliku lõpu.",
    physicalInstruction: "Veereta sinist täringut ja jäta tagasitulnud töövõtja marker objekti kõrvale.",
  },
  "happy-ending-payment": {
    code: "S-07",
    title: "Õnneliku lõpu maksepott",
    instruction: "Jaota maksepott kuni kahe arve vahel. Tagasitulnud töövõtjal on esimese sobiva makse eelis.",
    physicalInstruction: "Aseta kaks maksemarkerit objekti kõrvale ja liiguta neid jaotuse järjekorras.",
  },
  "direct-payment-roll": {
    code: "J-66",
    title: "Kolmepoolse otsetasumise jokker",
    instruction: "Topeltkuus avab otsetasumise kinnituse. Kolm lubadust või Endise koostööpartneri abi annab ühe täringu kordusviske.",
    physicalInstruction: "Aseta Special Power kaart mängija põhiarve kõrvale ja veereta punast ning sinist täringut.",
  },
  "direct-payment-confirmation": {
    code: "J-67",
    title: "Kinnita otsetasumine",
    instruction: "Põhiarve liigub otse tasumisele. Tarnijakrediit jääb eraldi taastada.",
    physicalInstruction: "Liiguta põhiarve marker tasutud väljale; krediidimarkerit ära liiguta.",
  },
  "turn-end": {
    code: "K-06",
    title: "Sulge käik",
    instruction: "Kinnita võimalik pääsemine ja anna käik edasi.",
    physicalInstruction: "Liiguta projektijuhi telefonimärk päripäeva järgmisele süsteemi jäänud mängijale.",
  },
  escaped: {
    code: "E-01",
    title: "Mängija pääses",
    instruction: "Pääsenud mängija krediit on lukus ja talle uusi kohustusi ei lisata.",
    physicalInstruction: "Pööra mängijalaud küljele „PÄÄSENUD” ja aseta märk „AINULT ETTEMAKS”.",
  },
  bankruptcy: {
    code: "X-99",
    title: "Pankrotivoor",
    instruction: "Ühine kriitiline piir on täitunud. Enne pankrotivooru pääsenud säilitavad oma kohad.",
    physicalInstruction: "Aseta süsteemi jäänud mängijalauad kaotuse küljele.",
  },
  complete: {
    code: "E-99",
    title: "Kõik on süsteemist väljas",
    instruction: "Pääsemise järjekord määrab lõplikud kohad.",
    physicalInstruction: "Järjesta mängijalauad pääsemiskoha järgi.",
  },
};

export const MARKET_CONDITION_LABELS: Record<MarketCondition, string> = {
  "invoice-14": "14 päeva arve",
  "prepay-50": "50% ettemaks",
  "prepay-100": "100% ettemaks",
};

export const BOARD_CONTENT = {
  title: "Mäng on pooleli",
  currentTurn: "Aktiivne protsess",
  physicalAction: "Füüsilisel laual",
  actionHeading: "Digitaalne juhis",
  playersHeading: "Töövõtjad ja tarnijad",
  activePlayer: "AKTIIVNE",
  stoppedPlayer: "TÖÖ PEATUNUD",
  escapedPlayer: "PÄÄSENUD",
  invoice: "Põhiarve",
  credit: "Tarnijakrediit",
  promises: "Lubadusi",
  regionsHeading: "Turupiirkonnad",
  fictionalRegions: "Juhuslik väljamõeldud mänguseis — mitte päris turu kirjeldus.",
  trust: "Usaldus",
  contractorAvailability: "Töövõtjate saadavus",
  projectsHeading: "Aktiivsed objektid",
  noProjects: "Aktiivseid objekte ei ole.",
  fixedRegion: "Fikseeritud piirkond",
  progress: "Progress",
  paymentAvailable: "Maksepott",
  roles: "Vajalikud rollid",
  economyHeading: "Süsteemi rõhk",
  supplierDebt: "Tarnijate arved",
  stateDebt: "Riigivõlg",
  arrestLine: "arestijoon 80%",
  movementLabel: "Liikumise tulemus",
  confirmMovement: "Kinnita liikumine",
  startTurn: "Alusta käiku",
  openProject: "Ava objekt",
  promiseCount: "lubaduste arv",
  givePromises: "Anna lubadused",
  returnDie: "tagasituleku täring",
  confirmReturn: "Kinnita tagasitulek",
  paymentAmount: "Makse suurus: 10 000 €",
  payPlayer: "Suuna makse",
  payProject: "Suuna ettemaks",
  escape: "pääseb süsteemist",
  endTurn: "Lõpeta käik",
  undoTurn: "Taasta käigu algus",
  upcomingFreshContractor: "Fresh Contractor™ avaneb järgmises reeglietapis; selles vaates ei saa seda veel käivitada.",
  freshContractor: "Fresh Contractor™",
} as const;

export const FRESH_CONTRACTOR_LABELS: Record<ProjectState["freshContractorStatus"], string> = {
  idle: "Ootel",
  searching: "Otsing käib",
  refused: "Keeldus",
  "one-turn-only": "Üheks käiguks",
  "prepayment-required": "Nõuab ettemaksu",
  "standard-terms": "Tavatingimused",
};

export const SPECIAL_EVENT_CONTENT = {
  freshContractorLine: "A breath of fresh air — with a serious smell of bullshit.",
  freshDieLabel: "Fresh Contractor™ täring",
  freshConfirm: "Kinnita uue töövõtja vastus",
  freshStart: "Käivita Fresh Contractor™",
  freshModifier: (region: number, trust: number) => `Piirkond ${region > 0 ? "+" : ""}${region}, usaldus ${trust > 0 ? "+" : ""}${trust}.`,
  happyDieLabel: "Õnneliku lõpu täring",
  happyConfirm: "Kinnita lõpuveeretus",
  happyPriority: (name: string) => `Esimene eelis: ${name}`,
  happyPayment: (name: string) => `Õnneliku lõpu makse: ${name}`,
  happyPot: (amount: string, allocations: number) => `${amount} · jaotusi alles ${allocations}`,
  directStart: (name: string) => `${name} proovib otsetasumise jokkerit`,
  directConfirm: "Kinnita otsetasumine",
  supportNote: "Endine koostööpartner jääb uutest kohustustest välja ja saab kord voorus valida ühe abi.",
  supportReroll: (supporter: string, target: string) => `${supporter} annab ${target.endsWith("s") ? `${target.slice(0, -1)}sele` : `${target}le`} kordusviske`,
  supportTrust: (supporter: string, region: string) => `${supporter} lisab ${region} piirkonnale usaldusmarkeri`,
} as const;

export const END_SCREEN_CONTENT = {
  escapedHeading: "Mängija pääses süsteemist",
  bankruptcyHeading: "Mäng lõppes pankrotiga",
  completeHeading: "Mäng on lõppenud",
  escapedList: "Pääsenud",
  remainingList: "Süsteemi jäänud",
  retreat: "Väljamõeldud RISKanderi juht viibib strateegilisel mereretriidil — suund kolme tuule poole.",
  newGame: "Uus mäng",
  share: "Jaga kokkuvõtet",
  shared: "Kokkuvõte jagatud.",
  shareFailed: "Kokkuvõtte jagamine ei õnnestunud.",
  shareTitle: "RISKanderi mängu kokkuvõte",
} as const;

export const DICE_CONTENT = {
  modeLegend: "Täringuviis",
  digitalMode: "Veereta rakenduses",
  physicalMode: "Sisesta füüsiline tulemus",
  opportunityLabel: "Sinine täring",
  opportunityMeaning: "võimalus",
  riskLabel: "Punane täring",
  riskMeaning: "risk",
  pairLabel: "Punase ja sinise täringu tulemus",
  digitalRoll: "Veereta täringuid",
  rolling: "Veeretan…",
  confirmPhysical: "Kinnita veeretus",
  rerollLegend: "Kordusvise",
  rerollBoth: "Veereta mõlemad",
  rerollBlue: "Veereta ainult sinine",
  rerollRed: "Veereta ainult punane",
  dieResult: (label: string, value: number | string) => `${label}: ${value}`,
  result: (blue: number, red: number) => `Tulemus: sinine ${blue}, punane ${red}.`,
} as const;
