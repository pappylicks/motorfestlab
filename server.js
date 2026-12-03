
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ==========================================
// 1. SERVER CONFIGURATION
// ==========================================

app.disable("x-powered-by");

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true }));
app.use(require("./community-meta"));

app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// 2. GRAND RACE META VEHICLE DATABASE
// ==========================================

const GRAND_RACE_META_DB = {
  "Hypercar": [
    {
      name: "Pagani Imola",
      type: "Technical / Cornering Meta",
      description: "Strong grip and downforce through sharp chicanes and technical sections."
    },
    {
      name: "Bugatti Chiron SS 300+",
      type: "Top Speed King",
      description: "Top-speed-focused option for long straights and slipstream sections."
    },
    {
      name: "Gordon Murray Automotive T.50",
      type: "High-RPM / Slipstream",
      description: "Lightweight, high-revving platform suited to drafting and fast-flowing routes."
    },
    {
      name: "Koenigsegg Agera R",
      type: "All-Rounder",
      description: "Balanced combination of high speed and predictable handling."
    }
  ],

  "Street Tier 2": [
    {
      name: "Ferrari F40 / F50",
      type: "Handling / Technical",
      description: "Responsive rotation and strong cornering potential on tighter routes."
    },
    {
      name: "Lamborghini Huracán LP610-4",
      type: "AWD Traction / Sprint",
      description: "Strong launch traction and confidence in changing conditions."
    },
    {
      name: "Nissan Skyline GT-R (R34)",
      type: "Technical Cornering",
      description: "AWD traction makes it a strong candidate for technical street circuits."
    }
  ],

  "Street Tier 1": [
    {
      name: "Porsche 911 Carrera RS 2.7",
      type: "Overall Class Recommendation",
      description: "Lightweight, balanced platform with strong cornering potential."
    },
    {
      name: "Volkswagen Golf GTI 1800",
      type: "Agility / Acceleration",
      description: "Nimble hatchback suited to tight routes and quick direction changes."
    },
    {
      name: "Mazda MX-5 Miata NA / RX-7",
      type: "Handling / Technical",
      description: "Responsive steering and corner-entry potential."
    }
  ],

  "Racing": [
    {
      name: "Gordon Murray T.50s",
      type: "Speed / Acceleration",
      description: "High-performance track-focused option for fast circuits."
    },
    {
      name: "Saleen S7R / Ferrari 458 GT2",
      type: "Cornering Precision",
      description: "Aerodynamic track platforms suited to fast sweepers."
    },
    {
      name: "Lamborghini Gallardo Super Trofeo",
      type: "AWD Track Grip",
      description: "Stable-feeling option for crowded starts and consistent laps."
    }
  ],

  "Alpha GP": [
    {
      name: "Red Bull RB14 / RB18",
      type: "Maximum Downforce",
      description: "High-downforce platforms designed for rapid direction changes."
    },
    {
      name: "Creators SM71 / IVT Alpha Mark II",
      type: "All-Rounder",
      description: "Stable platforms suited to fast, flowing sections."
    }
  ],

  "Drift": [
    {
      name: "Hoonigan Ford Mustang Hoonicorn",
      type: "High-Score / Drift",
      description: "High power for maintaining long, high-angle slides."
    },
    {
      name: "Koenigsegg Agera R Drift Edition",
      type: "High-Speed Drift",
      description: "Speed-oriented drift option for long, sweeping zones."
    }
  ],

  "Rally / Rally Raid": [
    {
      name: "Porsche 959 RAID",
      type: "Rough Terrain Stability",
      description: "Stable off-road platform for rough terrain and jumps."
    },
    {
      name: "Citroën C3 Racing / Peugeot 205",
      type: "Acceleration / Dirt Grip",
      description: "Options focused on traction and acceleration on dirt and gravel."
    }
  ]
};

// ==========================================
// 3. VEHICLE-SPECIFIC TUNING PRESETS
// ==========================================

const INDEPENDENT_CAR_DB = {

  "gordon murray automotive t.50": {
    drivetrain: "RWD",
    engineLayout: "Mid-Engine",

    sliders: {
      arbFront: "+10%",
      arbRear: "-10%",
      springFront: "+15%",
      springRear: "0%",
      damperFront: "+10%",
      damperRear: "-5%",
      aeroDownforce: "-15% (-3 notches)",
      brakeBalance: "48% Front / 52% Rear",
      gearRatio: "+10% (Speed)",
      steeringSensitivity: "+3 notches"
    },

    metaTips: "Mid-engine V12 preset. Designed to balance front and rear response. Test carefully under trail braking."
  },

  "porsche 911 gt3 rs": {
    drivetrain: "RWD",
    engineLayout: "Rear-Engine",

    sliders: {
      arbFront: "-15%",
      arbRear: "+25%",
      springFront: "-10%",
      springRear: "+20%",
      damperFront: "-5%",
      damperRear: "+15%",
      aeroDownforce: "+20% (+4 notches)",
      brakeBalance: "45% Front / 55% Rear",
      gearRatio: "+5% (Speed)",
      steeringSensitivity: "+4 notches"
    },

    metaTips: "Rear-engine preset intended to encourage rotation. Reduce aggressive adjustments if the rear becomes unstable."
  },

  "nissan skyline gt-r (r34)": {
    drivetrain: "AWD",
    engineLayout: "Front-Engine",

    sliders: {
      arbFront: "-20%",
      arbRear: "+30%",
      springFront: "-10%",
      springRear: "+15%",
      damperFront: "-10%",
      damperRear: "+10%",
      aeroDownforce: "0% (0 notches)",
      brakeBalance: "46% Front / 54% Rear",
      gearRatio: "-5% (Acceleration)",
      steeringSensitivity: "+3 notches"
    },

    metaTips: "Front-engine AWD preset intended to reduce understeer and improve corner-entry rotation."
  }
};

// ==========================================
// 4. VALIDATION & NORMALIZATION
// ==========================================

const VALID_DRIVETRAINS = ["FWD", "RWD", "AWD"];

const VALID_ENGINE_LAYOUTS = [
  "Front-Engine",
  "Mid-Engine",
  "Rear-Engine"
];

const VALID_CATEGORIES = Object.keys(GRAND_RACE_META_DB);

const DEFAULT_ASSISTS = {
  tractionControl: "OFF",
  abs: "ON",
  esp: "OFF",
  countersteerAssist: "OFF",
  transmission: "Manual"
};

function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function formatPercent(value) {
  return `${value > 0 ? "+" : ""}${value}%`;
}

function validateEnum(value, allowed, field) {
  if (!allowed.includes(value)) {
    const error = new Error(
      `Invalid ${field}. Allowed values: ${allowed.join(", ")}`
    );

    error.status = 400;
    throw error;
  }

  return value;
}

// ==========================================
// 5. VEHICLE PRESET MATCHING
// ==========================================

function findVehiclePreset(carName) {
  const normalizedInput = normalizeName(carName);

  if (normalizedInput.length < 5) {
    return null;
  }

  // Exact match first.

  if (INDEPENDENT_CAR_DB[normalizedInput]) {
    return INDEPENDENT_CAR_DB[normalizedInput];
  }

  // Safer partial matching.

  const matches = Object.entries(INDEPENDENT_CAR_DB)
    .filter(([key]) => {
      const normalizedKey = normalizeName(key);

      return (
        normalizedInput.length >= 8 &&
        (
          normalizedKey.includes(normalizedInput) ||
          normalizedInput.includes(normalizedKey)
        )
      );
    })
    .sort((a, b) => b[0].length - a[0].length);

  return matches.length ? matches[0][1] : null;
}

// ==========================================
// 6. MAIN PRO SETTINGS CALCULATOR
// ==========================================

function computeIndependentProSettings(
  carName,
  drivetrain,
  engineLayout,
  category
) {

  const matchedPreset = findVehiclePreset(carName);

  // VEHICLE-SPECIFIC PRESET

  if (matchedPreset) {
    return {
      carName,

      // Use the actual preset specifications.
      drivetrain: matchedPreset.drivetrain,
      engineLayout: matchedPreset.engineLayout,

      category,

      sliders: { ...matchedPreset.sliders },

      assists: { ...DEFAULT_ASSISTS },

      metaTips: matchedPreset.metaTips,

      isExplicitMatch: true,
      presetType: "vehicle-specific",

      disclaimer:
        "Vehicle-specific starting preset. In-game handling, installed parts and vehicle configuration may affect results."
    };
  }

  // GENERAL CALCULATION

  let arbF = 0;
  let arbR = 0;

  let springF = 0;
  let springR = 0;

  let damperF = 0;
  let damperR = 0;

  let brakeBias = 50;

  let aero = "0% (0 notches)";
  let gears = "0%";
  let steer = "+3 notches";

  // DRIVETRAIN

  if (drivetrain === "FWD") {
    arbF = -25;
    arbR = 35;

    springF = -15;
    springR = 25;

    brakeBias = 44;

  } else if (drivetrain === "AWD") {
    arbF = -15;
    arbR = 20;

    springF = -5;
    springR = 10;

    brakeBias = 47;

  } else {
    arbF = 5;
    arbR = -5;

    springF = 10;
    springR = 0;

    brakeBias = 49;
  }

  // ENGINE LAYOUT

  if (engineLayout === "Rear-Engine") {
    arbF -= 10;
    arbR += 15;

    springR += 15;

    brakeBias -= 3;

  } else if (engineLayout === "Mid-Engine") {
    arbF += 5;
    arbR -= 10;

    springF += 10;

    gears = "+5% (Speed)";

  } else {
    arbF -= 5;
    arbR += 10;

    springF -= 5;
  }

  // CATEGORY ADJUSTMENTS

  const categoryLower = category.toLowerCase();

  if (categoryLower.includes("hypercar")) {

    aero = "-15% (-3 notches)";
    gears = "+10% (Speed)";

  } else if (categoryLower.includes("drift")) {

    arbF = -35;
    arbR = 50;

    springF = -20;
    springR = 40;

    brakeBias = 42;

    aero = "-25% (-5 notches)";
    gears = "-15% (Acceleration)";
  }

  // FINAL RESPONSE

  return {
    carName,
    drivetrain,
    engineLayout,
    category,

    sliders: {
      arbFront: formatPercent(arbF),
      arbRear: formatPercent(arbR),

      springFront: formatPercent(springF),
      springRear: formatPercent(springR),

      damperFront: formatPercent(damperF),
      damperRear: formatPercent(damperR),

      aeroDownforce: aero,

      brakeBalance:
        `${brakeBias}% Front / ${100 - brakeBias}% Rear`,

      gearRatio: gears,

      steeringSensitivity: steer
    },

    assists: { ...DEFAULT_ASSISTS },

    metaTips:
      `General ${drivetrain} ${engineLayout} ${category} starting setup. Values are heuristic recommendations based on the selected configuration.`,

    isExplicitMatch: false,
    presetType: "calculated-baseline",

    disclaimer:
      "This is a calculated starting setup, not a verified optimal tune for this specific vehicle. Adjust in-game based on handling and route."
  };
}

// ==========================================
// 7. API: SERVER HEALTH
// ==========================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "online",
    service: "Motorfest Build Lab",
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// 8. API: GRAND RACE META DATABASE
// ==========================================

app.get("/api/grand-race-meta", (req, res) => {

  // Preserve the original response structure
  // for frontend compatibility.

  res.status(200).json(GRAND_RACE_META_DB);
});

// ==========================================
// 9. API: PRO SETTINGS CALCULATOR
// ==========================================

app.get("/api/pro-settings", (req, res, next) => {

  try {

    const carName =
      typeof req.query.car === "string"
        ? req.query.car.trim()
        : "Gordon Murray Automotive T.50";

    const drivetrain =
      req.query.drivetrain || "RWD";

    const engineLayout =
      req.query.engineLayout || "Mid-Engine";

    const category =
      req.query.category || "Hypercar";

    if (!carName || carName.length > 100) {
      const error = new Error(
        "Car name must contain between 1 and 100 characters."
      );

      error.status = 400;
      throw error;
    }

    validateEnum(
      drivetrain,
      VALID_DRIVETRAINS,
      "drivetrain"
    );

    validateEnum(
      engineLayout,
      VALID_ENGINE_LAYOUTS,
      "engineLayout"
    );

    validateEnum(
      category,
      VALID_CATEGORIES,
      "category"
    );

    const result = computeIndependentProSettings(
      carName,
      drivetrain,
      engineLayout,
      category
    );

    res.status(200).json({
      success: true,
      data: result
    });

  } catch (error) {
    next(error);
  }
});

// ==========================================
// 10. API: UNKNOWN ENDPOINTS
// ==========================================

app.use("/api", (req, res) => {

  res.status(404).json({
    success: false,
    error: "API endpoint not found",
    path: req.originalUrl
  });

});

// ==========================================
// 11. GLOBAL ERROR HANDLING
// ==========================================

app.use((err, req, res, next) => {

  console.error("Server Error:", err.message);

  const status = err.status || 500;

  res.status(status).json({
    success: false,
    error:
      status === 500
        ? "Internal server error"
        : err.message
  });

});

// ==========================================
// 12. START SERVER
// ==========================================

app.listen(PORT, () => {

  console.log("----------------------------------");
  console.log(" MOTORFEST BUILD LAB");
  console.log("----------------------------------");
  console.log(` Server running on port ${PORT}`);
  console.log(" API Status: /api/health");
  console.log(" Meta Database: /api/grand-race-meta");
  console.log(" Pro Settings: /api/pro-settings");
  console.log("----------------------------------");

});
