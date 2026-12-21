--!nocheck
--!nolint
--!native
-- Généré par roblox/tools/js2luau.mjs depuis src/config.js : ne pas modifier à la main.
local __bit = require("./jsbit")
local ____lualib = require("./lualib_bundle")
local __TS__New = ____lualib.__TS__New
local __TS__StringReplace = ____lualib.__TS__StringReplace
local ____exports = {}
____exports.VERSION = "2.6"
____exports.BUILD = (function()
    do
        local function ____catch(e)
            return true, ""
        end
        local ____try, ____hasReturned, ____returnValue = pcall(function()
            local d = __TS__New(Date, __BUILD_TIME__)
            local f = __TS__StringReplace(
                d:toLocaleString("fr-FR", {
                    timeZone = "Europe/Paris",
                    day = "2-digit",
                    month = "2-digit",
                    hour = "2-digit",
                    minute = "2-digit"
                }),
                ",",
                ""
            )
            return true, f .. (if __bit.truthy(__BUILD_SHA__) then " · " .. __bit.str(__BUILD_SHA__) else "")
        end)
        if not ____try then
            ____hasReturned, ____returnValue = ____catch(____hasReturned)
        end
        if ____hasReturned then
            return ____returnValue
        end
    end
end)()
____exports.NET_PREFIX = "echofall-v1-"
____exports.HEX_R = 60
____exports.GRID_RADIUS = 3
____exports.SHIP = __bit.obj({y = 190, speed = 30}, {"y", "speed"})
____exports.P = __bit.obj({
    radius = 0.4,
    height = 1.8,
    crouchHeight = 1.15,
    eye = 1.62,
    crouchEye = 1,
    walk = 5.4,
    sprint = 8.2,
    crouch = 2.9,
    jump = 6.6,
    gravity = 20,
    step = 0.55,
    slideBoost = 11.5,
    slideTime = 0.95,
    voidY = -90,
    maxHp = 100
}, {
    "radius",
    "height",
    "crouchHeight",
    "eye",
    "crouchEye",
    "walk",
    "sprint",
    "crouch",
    "jump",
    "gravity",
    "step",
    "slideBoost",
    "slideTime",
    "voidY",
    "maxHp"
})
____exports.HITBOX = __bit.obj({head = {1.37, 0.37}, body = {0.72, 0.36}, legs = {0.28, 0.3}}, {"head", "body", "legs"})
____exports.GRAPPLE = __bit.obj({
    range = 60,
    speed = 30,
    charges = 2,
    recharge = 9,
    maxTime = 1.8
}, {
    "range",
    "speed",
    "charges",
    "recharge",
    "maxTime"
})
____exports.SECTOR_EVENTS = __bit.obj(
    {
        lava = __bit.obj({
            name = "Pluie de lave",
            biome = "volcan",
            dur = 18,
            ico = "🌋",
            desc = "Le volcan crache des bombes : surveille les cercles rouges"
        }, {
            "name",
            "biome",
            "dur",
            "ico",
            "desc"
        }),
        blackout = __bit.obj({
            name = "Panne de courant",
            biome = "ville",
            biomes = {"ville", "village", "kasbah"},
            dur = 45,
            ico = "🌑",
            desc = "Le quartier plonge dans le noir, la carte est brouillée"
        }, {
            "name",
            "biome",
            "biomes",
            "dur",
            "ico",
            "desc"
        }),
        tide = __bit.obj({
            name = "Marée haute",
            biome = "lagon",
            dur = 55,
            ico = "🌊",
            desc = "Le lagon déborde sur la plage"
        }, {
            "name",
            "biome",
            "dur",
            "ico",
            "desc"
        }),
        blizzard = __bit.obj({
            name = "Blizzard",
            biome = "pics",
            biomes = {"pics", "toundra", "glacier", "sapins"},
            dur = 50,
            ico = "❄️",
            desc = "Tempête de neige : on n’y voit plus au-delà de 30 m",
            storm = "#e4ecfa"
        }, {
            "name",
            "biome",
            "biomes",
            "dur",
            "ico",
            "desc",
            "storm"
        }),
        sandstorm = __bit.obj({
            name = "Tempête de sable",
            biome = "dunes",
            biomes = {"dunes", "salines", "canyon"},
            dur = 50,
            ico = "🌪️",
            desc = "Le sable masque tout au-delà de 30 m",
            storm = "#e2b27c"
        }, {
            "name",
            "biome",
            "biomes",
            "dur",
            "ico",
            "desc",
            "storm"
        })
    },
    {
        "lava",
        "blackout",
        "tide",
        "blizzard",
        "sandstorm"
    }
)
____exports.LAVA_BOMB = __bit.obj({fall = 2.2, r = 6, dmg = 55, min = 8}, {"fall", "r", "dmg", "min"})
____exports.ANOMALIES = __bit.obj(
    {
        lune = __bit.obj({name = "Gravité lunaire", ico = "🌙", color = "#c9d4ff", desc = "Gravité divisée par deux : sauts immenses, chutes lentes"}, {"name", "ico", "color", "desc"}),
        ["or"] = __bit.obj({name = "Ruée vers l'or", ico = "💰", color = "#ffd24a", desc = "Butin au sol bien plus rare, coffres remplis d’épiques"}, {"name", "ico", "color", "desc"}),
        primes = __bit.obj({name = "Chasseurs de primes", ico = "🎯", color = "#ff5a6e", desc = "Le meilleur tueur est révélé sur la carte : abats-le pour un butin légendaire"}, {"name", "ico", "color", "desc"}),
        adrenaline = __bit.obj({name = "Adrénaline", ico = "⚡", color = "#7dff9a", desc = "Tout le monde court plus vite et régénère ses PV hors combat"}, {"name", "ico", "color", "desc"}),
        reliques = __bit.obj({name = "Pluie de reliquaires", ico = "📦", color = "#ffb547", desc = "Un reliquaire légendaire tombe chaque minute"}, {"name", "ico", "color", "desc"}),
        brume = __bit.obj({name = "Brume épaisse", ico = "🌫️", color = "#d4dceb", desc = "Visibilité réduite à 90 m : place aux embuscades"}, {"name", "ico", "color", "desc"}),
        festin = __bit.obj({name = "Festin", ico = "🍖", color = "#ff9a5c", desc = "Chaque élimination rend 50 PV et 25 de bouclier"}, {"name", "ico", "color", "desc"}),
        chaos = __bit.obj({name = "Chaos", ico = "🌀", color = "#c78cff", desc = "Les événements de secteur s’enchaînent sans répit"}, {"name", "ico", "color", "desc"})
    },
    {
        "lune",
        "or",
        "primes",
        "adrenaline",
        "reliques",
        "brume",
        "festin",
        "chaos"
    }
)
____exports.ANOMALY_KEYS = __bit.keys(____exports.ANOMALIES)
____exports.ANOM = __bit.obj({
    bountyKills = 2,
    bountyEvery = 5,
    regen = 4,
    regenDelay = 5,
    moonG = 0.5,
    speedK = 1.16,
    fogFar = 92,
    visK = 0.55
}, {
    "bountyKills",
    "bountyEvery",
    "regen",
    "regenDelay",
    "moonG",
    "speedK",
    "fogFar",
    "visK"
})
____exports.CONTRACTS = __bit.obj(
    {
        chasse = __bit.obj({
            ico = "🗡️",
            name = "Chasseur",
            text = "Élimine N adversaire",
            plural = "Élimine N adversaires",
            n = {1, 2}
        }, {
            "ico",
            "name",
            "text",
            "plural",
            "n"
        }),
        pillage = __bit.obj({ico = "🗝️", name = "Pilleur", text = "Ouvre N coffres", n = {2, 3}}, {"ico", "name", "text", "n"}),
        degats = __bit.obj({ico = "💥", name = "Artilleur", text = "Inflige N dégâts", n = {200, 350}}, {"ico", "name", "text", "n"}),
        balise = __bit.obj({ico = "📡", name = "Éclaireur", text = "Active la balise", n = {1, 1}}, {"ico", "name", "text", "n"}),
        route = __bit.obj({ico = "🏎️", name = "Pilote", text = "Parcours N m en véhicule", n = {400, 700}}, {"ico", "name", "text", "n"})
    },
    {
        "chasse",
        "pillage",
        "degats",
        "balise",
        "route"
    }
)
____exports.CONTRACT_KEYS = __bit.keys(____exports.CONTRACTS)
____exports.CONTRACT = __bit.obj({
    first = 45,
    gap = 18,
    time = 150,
    beaconR = 7,
    xp = 70
}, {
    "first",
    "gap",
    "time",
    "beaconR",
    "xp"
})
____exports.ARENA_RULES = __bit.obj(
    {
        normal = __bit.obj({name = "Classique", desc = "Armes de la manche"}, {"name", "desc"}),
        lowgrav = __bit.obj({name = "Faible gravité", desc = "Les sauts portent très loin"}, {"name", "desc"}),
        anchor = __bit.obj({name = "Ancre seulement", desc = "Poings ×2 et Ancre illimitée"}, {"name", "desc"}),
        snipers = __bit.obj({name = "Tireurs d'élite", desc = "Lancier et Vigie uniquement"}, {"name", "desc"})
    },
    {"normal", "lowgrav", "anchor", "snipers"}
)
____exports.ARENA_OT = __bit.obj({
    after = 70,
    dur = 45,
    r0 = 175,
    r1 = 9,
    dps = 8
}, {
    "after",
    "dur",
    "r0",
    "r1",
    "dps"
})
____exports.RESONANCE = __bit.obj({
    perKill = 40,
    perDmg = 0.2,
    passive = 0.35,
    radius = 75,
    duration = 6
}, {
    "perKill",
    "perDmg",
    "passive",
    "radius",
    "duration"
})
____exports.ECHO = __bit.obj({time = 40, hp = 40, shards = 3, reviveHp = 50}, {"time", "hp", "shards", "reviveHp"})
____exports.RARITY = {
    __bit.obj({key = "C", name = "Commun", color = "#c3cad6", mult = 1}, {"key", "name", "color", "mult"}),
    __bit.obj({key = "R", name = "Rare", color = "#4aa8ff", mult = 1.12}, {"key", "name", "color", "mult"}),
    __bit.obj({key = "É", name = "Épique", color = "#c06cff", mult = 1.25}, {"key", "name", "color", "mult"}),
    __bit.obj({key = "L", name = "Légendaire", color = "#ffb547", mult = 1.4}, {"key", "name", "color", "mult"})
}
____exports.AMMO = __bit.obj(
    {
        light = __bit.obj({
            name = "Munitions légères",
            short = "Légères",
            color = "#ffd76a",
            pack = 30,
            max = 210
        }, {
            "name",
            "short",
            "color",
            "pack",
            "max"
        }),
        heavy = __bit.obj({
            name = "Munitions lourdes",
            short = "Lourdes",
            color = "#7ef0a8",
            pack = 20,
            max = 120
        }, {
            "name",
            "short",
            "color",
            "pack",
            "max"
        }),
        shells = __bit.obj({
            name = "Cartouches",
            short = "Cartouches",
            color = "#ff7b6b",
            pack = 8,
            max = 40
        }, {
            "name",
            "short",
            "color",
            "pack",
            "max"
        }),
        energy = __bit.obj({
            name = "Cellules d'énergie",
            short = "Énergie",
            color = "#7ae7ff",
            pack = 30,
            max = 150
        }, {
            "name",
            "short",
            "color",
            "pack",
            "max"
        })
    },
    {"light", "heavy", "shells", "energy"}
)
____exports.AMMO_KEYS = __bit.keys(____exports.AMMO)
____exports.WEAPONS = __bit.obj(
    {
        fists = __bit.obj({
            name = "Poings",
            cls = "Mêlée",
            ammo = nil,
            dmg = 28,
            rpm = 110,
            auto = true,
            mag = 0,
            reload = 0,
            hip = 0,
            ads = 0,
            range = 2.6,
            head = 1,
            recoil = 0,
            zoom = 1,
            melee = true,
            move = 1.05,
            desc = "Toujours disponibles. Rapides, mais il faut être au contact."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "melee",
            "move",
            "desc"
        }),
        aiguille = __bit.obj({
            name = "Pistolet tactique",
            cls = "Pistolet",
            ammo = "light",
            dmg = 19,
            rpm = 380,
            auto = false,
            mag = 14,
            reload = 1.3,
            hip = 0.02,
            ads = 0.006,
            range = 90,
            head = 1.8,
            recoil = 0.012,
            zoom = 1.3,
            move = 1,
            desc = "Pistolet semi-automatique précis. Idéal pour survivre aux premières secondes."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        ruche = __bit.obj({
            name = "Pistolet-mitrailleur",
            cls = "Mitraillette",
            ammo = "light",
            dmg = 12,
            rpm = 880,
            auto = true,
            mag = 30,
            reload = 1.7,
            hip = 0.035,
            ads = 0.02,
            range = 55,
            head = 1.6,
            recoil = 0.006,
            zoom = 1.3,
            move = 1.05,
            desc = "Cadence infernale. Domine les combats en intérieur."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        strate = __bit.obj({
            name = "Fusil d'assaut",
            cls = "Fusil d'assaut",
            ammo = "heavy",
            dmg = 19,
            rpm = 600,
            auto = true,
            mag = 28,
            reload = 2.1,
            hip = 0.032,
            ads = 0.007,
            range = 160,
            head = 1.8,
            recoil = 0.01,
            zoom = 1.7,
            move = 0.95,
            desc = "Polyvalent et stable à moyenne distance."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        eventail = __bit.obj({
            name = "Fusil à pompe",
            cls = "Fusil à pompe",
            ammo = "shells",
            dmg = 11,
            pellets = 9,
            rpm = 72,
            auto = false,
            mag = 6,
            reload = 2.6,
            hip = 0.09,
            ads = 0.065,
            range = 28,
            head = 1.5,
            recoil = 0.05,
            zoom = 1.15,
            move = 0.95,
            desc = "9 plombs en éventail. Dévastateur à bout portant."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "pellets",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        lancier = __bit.obj({
            name = "Fusil de précision",
            cls = "Fusil de précision",
            ammo = "heavy",
            dmg = 92,
            rpm = 44,
            auto = false,
            mag = 4,
            reload = 2.9,
            hip = 0.09,
            ads = 0.0006,
            range = 420,
            head = 2,
            recoil = 0.07,
            zoom = 4.5,
            scope = true,
            move = 0.85,
            desc = "Lunette x4.5. Un tir à la tête brise presque tout."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "scope",
            "move",
            "desc"
        }),
        refracteur = __bit.obj({
            name = "Fusil laser",
            cls = "Arme à énergie",
            ammo = "energy",
            dmg = 7,
            rpm = 620,
            auto = true,
            mag = 45,
            reload = 2.3,
            hip = 0.012,
            ads = 0.006,
            range = 48,
            head = 1.3,
            recoil = 0.002,
            zoom = 1.4,
            beam = true,
            ramp = 1.9,
            move = 1,
            desc = "Rayon continu : plus tu restes sur ta cible, plus il chauffe (jusqu’à x1.9)."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "beam",
            "ramp",
            "move",
            "desc"
        }),
        orage = __bit.obj(
            {
                name = "Lance-grenades",
                cls = "Lance-grenades",
                ammo = "energy",
                ammoPer = 5,
                dmg = 80,
                splash = 5,
                rpm = 55,
                auto = false,
                mag = 3,
                reload = 3,
                hip = 0.01,
                ads = 0.004,
                range = 200,
                head = 1,
                recoil = 0.08,
                zoom = 1.3,
                proj = __bit.obj({speed = 55, grav = 6}, {"speed", "grav"}),
                move = 0.9,
                special = true,
                desc = "Arme de Reliquaire. Grenade explosive à zone d’effet (5 m)."
            },
            {
                "name",
                "cls",
                "ammo",
                "ammoPer",
                "dmg",
                "splash",
                "rpm",
                "auto",
                "mag",
                "reload",
                "hip",
                "ads",
                "range",
                "head",
                "recoil",
                "zoom",
                "proj",
                "move",
                "special",
                "desc"
            }
        ),
        tonnerre = __bit.obj({
            name = "Pistolet lourd",
            cls = "Pistolet",
            ammo = "light",
            dmg = 44,
            rpm = 150,
            auto = false,
            mag = 6,
            reload = 2,
            hip = 0.03,
            ads = 0.004,
            range = 120,
            head = 2,
            recoil = 0.05,
            zoom = 1.35,
            move = 1,
            desc = "Six coups lourds. Deux balles bien placées suffisent."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        faucheuse = __bit.obj({
            name = "Mitrailleuse légère",
            cls = "Mitrailleuse",
            ammo = "heavy",
            dmg = 16,
            rpm = 760,
            auto = true,
            mag = 60,
            reload = 3.6,
            hip = 0.05,
            ads = 0.013,
            range = 140,
            head = 1.5,
            recoil = 0.008,
            zoom = 1.5,
            move = 0.85,
            desc = "Chargeur de 60. Lente à recharger, impossible à arrêter en rafale."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        vigie = __bit.obj({
            name = "Carabine spéciale",
            cls = "Fusil de tireur",
            ammo = "heavy",
            dmg = 41,
            rpm = 210,
            auto = false,
            mag = 10,
            reload = 2.4,
            hip = 0.05,
            ads = 0.0025,
            range = 260,
            head = 1.9,
            recoil = 0.03,
            zoom = 2.6,
            move = 0.92,
            desc = "Semi-automatique à longue portée, viseur x2,6. Punit ceux qui restent à découvert."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        }),
        bullpup = __bit.obj({
            name = "Fusil bullpup",
            cls = "Fusil d'assaut",
            ammo = "heavy",
            dmg = 17,
            rpm = 720,
            auto = true,
            mag = 30,
            reload = 2.3,
            hip = 0.028,
            ads = 0.008,
            range = 140,
            head = 1.7,
            recoil = 0.009,
            zoom = 1.8,
            move = 0.98,
            desc = "Chargeur derrière la poignée : long canon dans un corps court. Rapide et précis."
        }, {
            "name",
            "cls",
            "ammo",
            "dmg",
            "rpm",
            "auto",
            "mag",
            "reload",
            "hip",
            "ads",
            "range",
            "head",
            "recoil",
            "zoom",
            "move",
            "desc"
        })
    },
    {
        "fists",
        "aiguille",
        "ruche",
        "strate",
        "eventail",
        "lancier",
        "refracteur",
        "orage",
        "tonnerre",
        "faucheuse",
        "vigie",
        "bullpup"
    }
)
____exports.WEAPON_KEYS = {
    "aiguille",
    "tonnerre",
    "ruche",
    "strate",
    "bullpup",
    "faucheuse",
    "eventail",
    "vigie",
    "lancier",
    "refracteur",
    "orage"
}
____exports.WEAPON_IDS = {
    "fists",
    "aiguille",
    "ruche",
    "strate",
    "eventail",
    "lancier",
    "refracteur",
    "orage",
    "tonnerre",
    "faucheuse",
    "vigie",
    "bullpup"
}
____exports.ITEMS = __bit.obj(
    {
        pansement = __bit.obj({
            name = "Pansement",
            kind = "heal",
            hp = 20,
            time = 2.2,
            max = 8,
            color = "#ff8fa3",
            icon = "✚",
            desc = "+20 PV (2,2 s)"
        }, {
            "name",
            "kind",
            "hp",
            "time",
            "max",
            "color",
            "icon",
            "desc"
        }),
        kit = __bit.obj({
            name = "Kit de soin",
            kind = "heal",
            hp = 100,
            time = 5.5,
            max = 3,
            color = "#ff4d6d",
            icon = "✚",
            desc = "PV au maximum (5,5 s)"
        }, {
            "name",
            "kind",
            "hp",
            "time",
            "max",
            "color",
            "icon",
            "desc"
        }),
        cellule = __bit.obj({
            name = "Cellule de bouclier",
            kind = "shield",
            sh = 25,
            time = 2.2,
            max = 8,
            color = "#6ad8ff",
            icon = "⬢",
            desc = "+25 bouclier (2,2 s)"
        }, {
            "name",
            "kind",
            "sh",
            "time",
            "max",
            "color",
            "icon",
            "desc"
        }),
        batterie = __bit.obj({
            name = "Batterie de bouclier",
            kind = "shield",
            sh = 125,
            time = 4.5,
            max = 3,
            color = "#2f8bff",
            icon = "⬢",
            desc = "Bouclier au maximum (4,5 s)"
        }, {
            "name",
            "kind",
            "sh",
            "time",
            "max",
            "color",
            "icon",
            "desc"
        }),
        onde = __bit.obj({
            name = "Grenade à onde",
            kind = "throw",
            max = 4,
            color = "#ffcf5a",
            icon = "◉",
            desc = "Onde de choc : 35 dégâts et projection."
        }, {
            "name",
            "kind",
            "max",
            "color",
            "icon",
            "desc"
        }),
        brume = __bit.obj({
            name = "Grenade brume",
            kind = "throw",
            max = 4,
            color = "#c9d3e6",
            icon = "☁",
            desc = "Nuage opaque pendant 12 s."
        }, {
            "name",
            "kind",
            "max",
            "color",
            "icon",
            "desc"
        })
    },
    {
        "pansement",
        "kit",
        "cellule",
        "batterie",
        "onde",
        "brume"
    }
)
____exports.ITEM_KEYS = __bit.keys(____exports.ITEMS)
____exports.ARMOR_MAX = {50, 75, 100, 125}
____exports.BIOMES = __bit.obj(
    {
        verdance = __bit.obj({
            name = "Verdance",
            ground = {"#62c9a0", "#55b994", "#79d6ac"},
            rock = "#8b80ad",
            trees = {10, 16},
            rocks = {3, 6},
            crystals = {0, 2},
            buildings = {1, 2},
            ruin = 0.2,
            leaf = {"#2fb89a", "#7be0b0", "#1f9e8a", "#5fd38e"},
            trunk = "#6b4a5e",
            crystal = {"#7af0ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "leaf",
            "trunk",
            "crystal"
        }),
        cristaux = __bit.obj({
            name = "Champs de Cristal",
            ground = {"#9d8fe0", "#8d7fd6", "#b0a3ec"},
            rock = "#6e62a8",
            trees = {2, 4},
            rocks = {3, 5},
            crystals = {9, 14},
            buildings = {1, 2},
            ruin = 0.5,
            leaf = {"#e08ad8", "#c86fe0", "#f2a6e6"},
            trunk = "#5d4a7e",
            crystal = {"#7af0ff", "#ff7ae0", "#b7a0ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "leaf",
            "trunk",
            "crystal"
        }),
        ruines = __bit.obj({
            name = "Ruines d'Aube",
            ground = {"#e8c590", "#dcb47f", "#f0d3a3"},
            rock = "#b59a86",
            trees = {2, 5},
            rocks = {4, 8},
            crystals = {0, 2},
            buildings = {3, 5},
            ruin = 0.85,
            leaf = {"#f0a05a", "#e0784f", "#f6c46b"},
            trunk = "#7a5a52",
            crystal = {"#ffd27a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "leaf",
            "trunk",
            "crystal"
        }),
        cite = __bit.obj({
            name = "Cité Suspendue",
            ground = {"#cfc7e0", "#c0b7d6", "#ddd6ec"},
            rock = "#9a92b8",
            trees = {3, 6},
            rocks = {0, 2},
            crystals = {1, 3},
            buildings = {4, 6},
            ruin = 0,
            tall = true,
            leaf = {"#7be0b0", "#5fc9a0"},
            trunk = "#6b4a5e",
            crystal = {"#7af0ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "tall",
            "leaf",
            "trunk",
            "crystal"
        }),
        braise = __bit.obj({
            name = "Plaines de Braise",
            ground = {"#e88a6a", "#d9775c", "#f09b7a"},
            rock = "#9c5f62",
            trees = {1, 3},
            rocks = {8, 13},
            crystals = {2, 5},
            buildings = {1, 3},
            ruin = 0.6,
            leaf = {"#ffcf6a", "#ff9f5a"},
            trunk = "#6b4048",
            crystal = {"#ffb35a", "#ff6a6a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "leaf",
            "trunk",
            "crystal"
        }),
        montagne = __bit.obj({
            name = "Hautes Cimes",
            ground = {"#7fb08e", "#6fa080", "#93c09e"},
            rock = "#8a8aa6",
            trees = {12, 18},
            rocks = {6, 10},
            crystals = {0, 1},
            buildings = {0, 1},
            ruin = 0.3,
            snow = "#f4f6ff",
            leaf = {"#2f8f78", "#3fa58a", "#257a6a"},
            trunk = "#5b4252",
            crystal = {"#bfe8ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "snow",
            "leaf",
            "trunk",
            "crystal"
        }),
        jungle = __bit.obj({
            name = "Jungle Émeraude",
            ground = {"#3f9a62", "#358a56", "#4fae70"},
            rock = "#6f8a7a",
            trees = {34, 46},
            rocks = {3, 6},
            crystals = {0, 1},
            buildings = {0, 2},
            ruin = 0.9,
            style = "temple",
            leaf = {"#1f9a5a", "#2fb86a", "#14804e", "#5fd06a"},
            trunk = "#5e4632",
            crystal = {"#8affb0"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "leaf",
            "trunk",
            "crystal"
        }),
        lagon = __bit.obj({
            name = "Lagon Turquoise",
            ground = {"#eadba8", "#e0cf98", "#f2e6bc"},
            rock = "#b8a48e",
            trees = {6, 10},
            rocks = {2, 4},
            crystals = {0, 0},
            buildings = {1, 2},
            ruin = 0.1,
            style = "cabin",
            leaf = {"#3fc48a", "#6ad89a"},
            trunk = "#8a6a4e",
            crystal = {"#7af0ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "leaf",
            "trunk",
            "crystal"
        }),
        ville = __bit.obj({
            name = "Ville Basse",
            ground = {"#9a94ae", "#8f89a4", "#a59fb8"},
            rock = "#7a7490",
            trees = {0, 0},
            rocks = {0, 0},
            crystals = {0, 0},
            buildings = {0, 0},
            ruin = 0,
            style = "hlm",
            leaf = {"#4fb88a", "#6ac89a", "#3fa07a"},
            trunk = "#6b4a5e",
            crystal = {"#7af0ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "leaf",
            "trunk",
            "crystal"
        }),
        volcan = __bit.obj({
            name = "Volcan Ardent",
            ground = {"#5a4650", "#4e3c46", "#68525c"},
            rock = "#3a3038",
            trees = {2, 4},
            rocks = {12, 18},
            crystals = {2, 4},
            buildings = {0, 1},
            ruin = 1,
            lava = true,
            leaf = {"#5a4a4a", "#6a5050"},
            trunk = "#3a2a2a",
            crystal = {"#ff7a3a", "#ffb35a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "lava",
            "leaf",
            "trunk",
            "crystal"
        }),
        toundra = __bit.obj({
            name = "Toundra Blanche",
            ground = {"#dde5f1", "#d0d9e8", "#e7edf7"},
            rock = "#8e98b6",
            trees = {7, 11},
            rocks = {4, 7},
            crystals = {0, 2},
            buildings = {1, 2},
            ruin = 0.2,
            style = "chalet",
            snowy = true,
            leaf = {"#2f6f66", "#3a7f74", "#285f5a"},
            trunk = "#5b4a52",
            crystal = {"#bff4ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "snowy",
            "leaf",
            "trunk",
            "crystal"
        }),
        sapins = __bit.obj({
            name = "Forêt de Sapins",
            ground = {"#d6e0ec", "#c8d3e3", "#e2e9f4"},
            rock = "#7f8aa8",
            trees = {30, 40},
            rocks = {3, 6},
            crystals = {0, 1},
            buildings = {0, 2},
            ruin = 0.3,
            style = "chalet",
            snowy = true,
            leaf = {"#25645a", "#2f7266", "#1f574f"},
            trunk = "#4f3e46",
            crystal = {"#bff4ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "snowy",
            "leaf",
            "trunk",
            "crystal"
        }),
        pics = __bit.obj({
            name = "Pics Gelés",
            ground = {"#cfd8e8", "#c2ccde", "#dbe3f0"},
            rock = "#7a84a4",
            trees = {8, 12},
            rocks = {7, 11},
            crystals = {1, 3},
            buildings = {0, 1},
            ruin = 0.3,
            snow = "#f4f7ff",
            snowy = true,
            leaf = {"#25645a", "#2f7266"},
            trunk = "#4f3e46",
            crystal = {"#bff4ff", "#9fe4ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "snow",
            "snowy",
            "leaf",
            "trunk",
            "crystal"
        }),
        glacier = __bit.obj({
            name = "Lac Gelé",
            ground = {"#b8daf0", "#a9cfea", "#c8e4f6"},
            rock = "#7fa4c4",
            trees = {0, 2},
            rocks = {2, 4},
            crystals = {8, 12},
            buildings = {1, 2},
            ruin = 0,
            style = "chalet",
            ice = true,
            snowy = true,
            leaf = {"#25645a"},
            trunk = "#4f3e46",
            crystal = {"#c8f6ff", "#8fe0ff", "#e0f4ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "ice",
            "snowy",
            "leaf",
            "trunk",
            "crystal"
        }),
        village = __bit.obj({
            name = "Village des Neiges",
            ground = {"#d8e0ec", "#cbd4e4", "#e4eaf4"},
            rock = "#8a8ea8",
            trees = {4, 7},
            rocks = {1, 3},
            crystals = {0, 1},
            buildings = {4, 6},
            ruin = 0,
            style = "chalet",
            tall = true,
            snowy = true,
            leaf = {"#2f6f66", "#3a7f74"},
            trunk = "#5b4a52",
            crystal = {"#ffd27a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "tall",
            "snowy",
            "leaf",
            "trunk",
            "crystal"
        }),
        sources = __bit.obj({
            name = "Sources Chaudes",
            ground = {"#c9d2de", "#bcc6d4", "#d6dee8"},
            rock = "#6f7690",
            trees = {4, 7},
            rocks = {8, 12},
            crystals = {0, 2},
            buildings = {0, 1},
            ruin = 0.4,
            style = "chalet",
            snowy = true,
            leaf = {"#2f6f66", "#3a7f74"},
            trunk = "#5b4a52",
            crystal = {"#9ff6e8"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "snowy",
            "leaf",
            "trunk",
            "crystal"
        }),
        dunes = __bit.obj({
            name = "Mer de Dunes",
            ground = {"#efc78a", "#e4b876", "#f5d49c"},
            rock = "#c4926a",
            trees = {3, 6},
            rocks = {2, 4},
            crystals = {0, 1},
            buildings = {0, 1},
            ruin = 0.85,
            cactus = true,
            leaf = {"#5a9a5a", "#6aaa62"},
            trunk = "#8a6a4e",
            crystal = {"#ffd27a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "cactus",
            "leaf",
            "trunk",
            "crystal"
        }),
        canyon = __bit.obj({
            name = "Canyon Rouge",
            ground = {"#d98c5c", "#cc7c4e", "#e49c6c"},
            rock = "#a4553c",
            trees = {4, 7},
            rocks = {6, 10},
            crystals = {0, 2},
            buildings = {0, 2},
            ruin = 0.5,
            cactus = true,
            leaf = {"#c89a4a", "#b8863e", "#a8a04a"},
            trunk = "#5e4030",
            crystal = {"#ffb35a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "cactus",
            "leaf",
            "trunk",
            "crystal"
        }),
        oasis = __bit.obj({
            name = "Oasis",
            ground = {"#e9cf94", "#dfc282", "#f1dca8"},
            rock = "#b89a72",
            trees = {8, 12},
            rocks = {2, 4},
            crystals = {0, 0},
            buildings = {1, 2},
            ruin = 0.2,
            style = "adobe",
            leaf = {"#3fae6a", "#5ac47a"},
            trunk = "#8a6a4e",
            crystal = {"#7af0ff"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "leaf",
            "trunk",
            "crystal"
        }),
        kasbah = __bit.obj({
            name = "Kasbah",
            ground = {"#e2c08e", "#d6b27e", "#ebcc9c"},
            rock = "#b48a66",
            trees = {2, 4},
            rocks = {0, 2},
            crystals = {0, 1},
            buildings = {5, 7},
            ruin = 0.1,
            style = "adobe",
            tall = true,
            leaf = {"#3fae6a", "#5ac47a"},
            trunk = "#8a6a4e",
            crystal = {"#ffd27a"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "style",
            "tall",
            "leaf",
            "trunk",
            "crystal"
        }),
        salines = __bit.obj({
            name = "Salines",
            ground = {"#f2ece2", "#e8e0d2", "#f8f4ec"},
            rock = "#c8b8a8",
            trees = {0, 0},
            rocks = {2, 4},
            crystals = {5, 9},
            buildings = {0, 1},
            ruin = 0.7,
            cactus = true,
            leaf = {"#5a9a5a"},
            trunk = "#8a6a4e",
            crystal = {"#ffc6dc", "#fff0f6", "#ffd8a8"}
        }, {
            "name",
            "ground",
            "rock",
            "trees",
            "rocks",
            "crystals",
            "buildings",
            "ruin",
            "cactus",
            "leaf",
            "trunk",
            "crystal"
        })
    },
    {
        "verdance",
        "cristaux",
        "ruines",
        "cite",
        "braise",
        "montagne",
        "jungle",
        "lagon",
        "ville",
        "volcan",
        "toundra",
        "sapins",
        "pics",
        "glacier",
        "village",
        "sources",
        "dunes",
        "canyon",
        "oasis",
        "kasbah",
        "salines"
    }
)
____exports.MAPS = __bit.obj(
    {
        archipel = __bit.obj(
            {
                name = "L'Archipel",
                sub = "Îles prismatiques au crépuscule",
                ico = "🏝️",
                color = "#ff9ec7",
                counts = __bit.obj({
                    verdance = 6,
                    montagne = 5,
                    jungle = 5,
                    lagon = 4,
                    cristaux = 3,
                    ruines = 3,
                    braise = 3,
                    ville = 3,
                    cite = 2,
                    volcan = 2
                }, {
                    "verdance",
                    "montagne",
                    "jungle",
                    "lagon",
                    "cristaux",
                    "ruines",
                    "braise",
                    "ville",
                    "cite",
                    "volcan"
                }),
                center = "cite",
                centerName = "Le Prisme",
                prism = "#7af0ff",
                arena = "montagne",
                events = {"lava", "blackout", "tide"},
                sky = __bit.obj({
                    top = "#170f38",
                    mid = "#5c3885",
                    hor = "#ff9e8c",
                    low = "#c48aa8",
                    sun = "#ffbf80",
                    stars = 1,
                    aurora = 0
                }, {
                    "top",
                    "mid",
                    "hor",
                    "low",
                    "sun",
                    "stars",
                    "aurora"
                }),
                fog = "#c48aa8",
                hemi = {"#d7c8ff", "#ffa58a", 2.1},
                sun = {"#ffd9b5", 2.4},
                clouds = {"#8c5c9e", "#ffd1d6"},
                isles = {"#a98fc4", "#5d4a86"},
                under = {"#4a3a78", "#2b2152"},
                weather = "motes"
            },
            {
                "name",
                "sub",
                "ico",
                "color",
                "counts",
                "center",
                "centerName",
                "prism",
                "arena",
                "events",
                "sky",
                "fog",
                "hemi",
                "sun",
                "clouds",
                "isles",
                "under",
                "weather"
            }
        ),
        givre = __bit.obj(
            {
                name = "Givrecime",
                sub = "Sommets enneigés sous les aurores",
                ico = "❄️",
                color = "#9fe4ff",
                counts = __bit.obj({
                    toundra = 7,
                    sapins = 8,
                    pics = 6,
                    glacier = 5,
                    village = 5,
                    sources = 4
                }, {
                    "toundra",
                    "sapins",
                    "pics",
                    "glacier",
                    "village",
                    "sources"
                }),
                center = "village",
                centerName = "La Couronne de Givre",
                prism = "#bff4ff",
                arena = "sapins",
                events = {"blizzard", "blackout"},
                sky = __bit.obj({
                    top = "#070b26",
                    mid = "#22386e",
                    hor = "#b4cff5",
                    low = "#8ea6d0",
                    sun = "#dfeaff",
                    stars = 1,
                    aurora = 1
                }, {
                    "top",
                    "mid",
                    "hor",
                    "low",
                    "sun",
                    "stars",
                    "aurora"
                }),
                fog = "#9eb3d8",
                hemi = {"#d4e2ff", "#7d8fc0", 1.75},
                sun = {"#e6eeff", 1.9},
                clouds = {"#56669a", "#eef4ff"},
                isles = {"#e2eaf6", "#56668f"},
                under = {"#46557f", "#222a4c"},
                weather = "snow"
            },
            {
                "name",
                "sub",
                "ico",
                "color",
                "counts",
                "center",
                "centerName",
                "prism",
                "arena",
                "events",
                "sky",
                "fog",
                "hemi",
                "sun",
                "clouds",
                "isles",
                "under",
                "weather"
            }
        ),
        dunes = __bit.obj(
            {
                name = "Mer de Dunes",
                sub = "Désert brûlant et cités d’argile",
                ico = "🏜️",
                color = "#ffc46a",
                counts = __bit.obj({
                    dunes = 8,
                    canyon = 7,
                    oasis = 5,
                    kasbah = 5,
                    salines = 4,
                    ruines = 4
                }, {
                    "dunes",
                    "canyon",
                    "oasis",
                    "kasbah",
                    "salines",
                    "ruines"
                }),
                center = "kasbah",
                centerName = "La Citadelle d’Or",
                prism = "#ffd27a",
                arena = "canyon",
                events = {"sandstorm", "blackout"},
                sky = __bit.obj({
                    top = "#2a5aa0",
                    mid = "#79a8d8",
                    hor = "#ffe2b4",
                    low = "#eec08e",
                    sun = "#fff2c8",
                    stars = 0,
                    aurora = 0
                }, {
                    "top",
                    "mid",
                    "hor",
                    "low",
                    "sun",
                    "stars",
                    "aurora"
                }),
                fog = "#eccb9c",
                hemi = {"#fff1dc", "#d8946a", 1.85},
                sun = {"#fff0d0", 2.5},
                clouds = {"#c4885e", "#fff2dc"},
                isles = {"#e6b070", "#93573a"},
                under = {"#8a4a36", "#4a2620"},
                weather = "dust"
            },
            {
                "name",
                "sub",
                "ico",
                "color",
                "counts",
                "center",
                "centerName",
                "prism",
                "arena",
                "events",
                "sky",
                "fog",
                "hemi",
                "sun",
                "clouds",
                "isles",
                "under",
                "weather"
            }
        )
    },
    {"archipel", "givre", "dunes"}
)
____exports.MAP_KEYS = __bit.keys(____exports.MAPS)
____exports.HEX_NAMES = {
    "Le Verger Suspendu",
    "Champs d'Opale",
    "Faille de Nacre",
    "Le Belvédère",
    "Quartier Lumen",
    "Plaine Cendrée",
    "Les Orgues",
    "Bastion Ivoire",
    "Jardins d'Écume",
    "Récif d'Ambre",
    "Halle des Échos",
    "Le Sanctuaire",
    "Pointe Céleste",
    "Les Terrasses",
    "Mont Vesper",
    "Cratère Doux",
    "Hameau Brisé",
    "Port-Nuée",
    "L'Observatoire",
    "Clairière Nova",
    "Les Arches",
    "Pic Aurore",
    "Les Lianes",
    "Anse Cobalt",
    "Quartier des Tours",
    "Gueule de Feu",
    "Col du Givre",
    "Temple Vert",
    "Baie des Lucioles",
    "Les Barres",
    "Coulée Rouge",
    "Crête Pâle",
    "Marais Doré",
    "Atoll Perdu",
    "Rue des Néons",
    "Forge Noire",
    "Vallon Secret",
    "Grand Ensemble",
    "Les Cascades"
}
____exports.MAP_NAMES = __bit.obj({archipel = ____exports.HEX_NAMES, givre = {
    "Col des Loups",
    "Combe Blanche",
    "Le Grand Névé",
    "Bois-Givré",
    "Refuge du Cerf",
    "Pic Boréal",
    "Lac Miroir",
    "Les Séracs",
    "Hameau des Lanternes",
    "Val Glacé",
    "Source Fumante",
    "Crête de Cristal",
    "Les Congères",
    "Forêt du Silence",
    "Moraine Bleue",
    "Le Belvédère Polaire",
    "Chalets Perdus",
    "Mont Frimas",
    "Anse de Glace",
    "Bains de Brume",
    "Les Stalactites",
    "Plateau Nordique",
    "Clairière Aurore",
    "Gorge du Vent",
    "Le Téléphérique",
    "Pointe des Phoques",
    "Les Igloos",
    "Faille Azur",
    "Vallon des Sapins",
    "Mont Hiver",
    "Lac aux Étoiles",
    "La Scierie",
    "Plaine des Yacks",
    "Combe aux Ours",
    "Fjord Pâle",
    "Grotte Bleue",
    "Les Tourbières"
}, dunes = {
    "Erg Doré",
    "Puits des Nomades",
    "Canyon Écarlate",
    "Médina Haute",
    "Souk des Vents",
    "Oued Sec",
    "Les Mesas",
    "Palmeraie",
    "Chott Blanc",
    "Tombeau des Rois",
    "Caravansérail",
    "Arche du Soleil",
    "Dune Chantante",
    "Ksar Rouge",
    "Lac de Sel",
    "Les Cheminées",
    "Ravin du Scorpion",
    "Fort de Sable",
    "Source Cachée",
    "Plateau Brûlé",
    "Les Obélisques",
    "Mirage",
    "Vallée des Os",
    "Porte du Désert",
    "Col des Chameaux",
    "Les Greniers",
    "Grande Mosaïque",
    "Cuvette Rose",
    "Pic Ocre",
    "Les Jardins Suspendus",
    "Aiguilles Rouges",
    "Mer de Sel",
    "Bastion d’Argile",
    "Les Tamaris",
    "Canyon Bleu",
    "Repos du Vent",
    "La Dune Mère"
}}, {"archipel", "givre", "dunes"})
____exports.BOT_NAMES = {
    "Vesper",
    "Nox",
    "Kaïro",
    "Lumen",
    "Orion_7",
    "Sable",
    "Zéphyr",
    "Mirage",
    "Astra",
    "Brume",
    "Cobalt",
    "Ember",
    "Fenrir",
    "Halo",
    "Iris",
    "Jinx",
    "Kestrel",
    "Lynx",
    "Mistral",
    "Nébula",
    "Onyx",
    "Pixel",
    "Quartz",
    "Rook",
    "Solstice",
    "Talon",
    "Umbra",
    "Vortex",
    "Wisp",
    "Xéno",
    "Yuki",
    "Zénith",
    "Ashkii",
    "Corvo",
    "Dune",
    "Elara"
}
____exports.PLAYER_COLORS = {
    "#5ef2ff",
    "#ff6b8b",
    "#ffd166",
    "#7cff9b",
    "#b388ff",
    "#ff9f43",
    "#4dabf7",
    "#f783ac",
    "#a9e34b",
    "#e599f7",
    "#63e6be",
    "#ffa8a8"
}
____exports.F = __bit.obj({
    crouch = 1,
    slide = 2,
    fall = 4,
    glide = 8,
    ship = 16,
    grapple = 32,
    fire = 64,
    ads = 128,
    heal = 256,
    veh = 512
}, {
    "crouch",
    "slide",
    "fall",
    "glide",
    "ship",
    "grapple",
    "fire",
    "ads",
    "heal",
    "veh"
})
____exports.ST = __bit.obj({alive = 0, echo = 1, dead = 2}, {"alive", "echo", "dead"})
____exports.ST_NAMES = {"alive", "echo", "dead"}
____exports.COLLAPSE_PLAN = {
    __bit.obj({n = 12, warn = 90, fall = 120}, {"n", "warn", "fall"}),
    __bit.obj({n = 10, warn = 165, fall = 195}, {"n", "warn", "fall"}),
    __bit.obj({n = 7, warn = 235, fall = 260}, {"n", "warn", "fall"}),
    __bit.obj({n = 4, warn = 290, fall = 312}, {"n", "warn", "fall"}),
    __bit.obj({n = 2, warn = 335, fall = 355}, {"n", "warn", "fall"}),
    __bit.obj({n = 1, warn = 375, fall = 395}, {"n", "warn", "fall"})
}
____exports.VOID_START = 415
____exports.RELIC_TIMES = {170, 290}
____exports.ARENA_PLAN = {}
function ____exports.falloff(w, d)
    local half = w.range * 0.5
    if d <= half then
        return 1
    end
    return math.max(0.55, 1 - 0.45 * (d - half) / half)
end
return ____exports
