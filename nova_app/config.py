"""
nova_app/config.py

Cosmic sector presets, Space Journey phases, and starter queries
for the NOVA AI 3D Galaxy Observatory.
"""

import os

DEFAULT_MODEL_ID = os.environ.get("GEMINI_MODEL", "gemini-4-hydrogen")

COSMIC_SECTORS = [
    {
        "id": "andromeda-core",
        "name": "Andromeda Core",
        "code": "NV-01 · GALAXY I",
        "target_morph": 0.0,
        "image": "/static/images/galaxy-1.jpg",
        "accent": "accent-cyan",
        "summary": (
            "A four-arm logarithmic spiral disc anchored by a high-temperature "
            "cyan-white stellar core and sweeping outer indigo dust lanes."
        ),
        "prompt": (
            "Explain the astrophysics and logarithmic spiral arm dynamics of "
            "Galaxy I (Andromeda Core NV-01)."
        ),
        "metrics": [
            {"label": "Span", "value": "124,000 ly"},
            {"label": "Spiral Arms", "value": "4 Logarithmic"},
            {"label": "Core Temp", "value": "29,100 K"},
        ],
    },
    {
        "id": "vela-singularity",
        "name": "Vela Singularity",
        "code": "NV-02 · GALAXY II",
        "target_morph": 1.0,
        "image": "/static/images/galaxy-2.jpg",
        "accent": "accent-violet",
        "summary": (
            "A post-collapse bipolar nebula jet radiating opposing azure "
            "and ultraviolet ionization plumes around a luminous central singularity."
        ),
        "prompt": (
            "What gravitational and magnetic forces shape Galaxy II, the "
            "Vela Singularity (NV-02)?"
        ),
        "metrics": [
            {"label": "Jet Span", "value": "66,800 ly"},
            {"label": "Morph State", "value": "100% Target"},
            {"label": "Emission", "value": "O III / H-alpha"},
        ],
    },
    {
        "id": "helical-shear",
        "name": "Helical Shear",
        "code": "PHASE 0.5 · TRANSITION",
        "target_morph": 0.52,
        "image": "/static/images/galaxy-1.jpg",
        "accent": "accent-blue",
        "summary": (
            "Mid-transformation helical curl wave where 52,000 GPU particles "
            "spiral through three-dimensional phase space with chromatic ionization."
        ),
        "prompt": (
            "Explain the helical curl math and color interpolation occurring "
            "midway between Galaxy I and Galaxy II."
        ),
        "metrics": [
            {"label": "Shear Peak", "value": "52% Morph"},
            {"label": "Curl Axis", "value": "Helical Y-Z"},
            {"label": "Shader Pass", "value": "Single Draw"},
        ],
    },
    {
        "id": "orbital-exoplanets",
        "name": "Orbital Exoplanets",
        "code": "SECTOR IV · DEBRIS RING",
        "target_morph": 1.0,
        "image": "/static/images/galaxy-2.jpg",
        "accent": "accent-horizon",
        "summary": (
            "Inclined asteroid belts and crescent-lit exoplanet clusters orbiting "
            "the outer perimeter of the Vela Singularity."
        ),
        "prompt": (
            "Tell me about the Orbital Exoplanets and the inclined debris belt "
            "surrounding the Vela Singularity."
        ),
        "metrics": [
            {"label": "Exoplanets", "value": "3 Clustered"},
            {"label": "Inclination", "value": "50.4 deg"},
            {"label": "Belt Radius", "value": "3.1 - 4.5 AU"},
        ],
    },
]

JOURNEY_CHAPTERS = [
    {
        "step": "01",
        "range": "0% - 25%",
        "title": "Orbital Equilibrium",
        "subtitle": "Logarithmic Spiral Cohesion",
        "description": (
            "At uMorph = 0.00, 52,000 star particles lock onto four logarithmic "
            "spiral arms around a cyan-white stellar core, rotating smoothly in "
            "gravitational balance."
        ),
        "telemetry": "pos = position · color = #22D3EE -> #3B82F6",
    },
    {
        "step": "02",
        "range": "25% - 55%",
        "title": "Helical Shear",
        "subtitle": "Staggered Vortex Cascade",
        "description": (
            "Scrolling deeper triggers per-particle stagger offsets, creating a "
            "cascading orbital vortex. A sinusoidal curl wave lifts stars out "
            "of the galactic plane."
        ),
        "telemetry": "arc = sin(t * PI) · swirl = rot2D(1.55 * arc)",
    },
    {
        "step": "03",
        "range": "55% - 85%",
        "title": "Spectral Inversion",
        "subtitle": "GPU Color-Space Recombination",
        "description": (
            "Electric blue arm stars ionize through cyan-violet plasma before "
            "re-condensing along opposing diagonal outflow lobes and an inclined "
            "debris ring."
        ),
        "telemetry": "vColor = mix(aColorA, aColorB, smoothstep(t))",
    },
    {
        "step": "04",
        "range": "85% - 100%",
        "title": "Singularity Horizon",
        "subtitle": "Bipolar Jet & Exoplanet Ring",
        "description": (
            "At uMorph = 1.00, Galaxy II stabilizes: a luminous central singularity "
            "flanked by opposing blue and violet nebula wings and three "
            "crescent-lit exoplanets."
        ),
        "telemetry": "pos = aPositionTarget · target = NV-02 (100%)",
    },
]

STARTER_QUERIES = [
    "Explain how Galaxy I morphs into Galaxy II",
    "What happens inside the Vela Singularity?",
    "How does the GLSL particle shader work?",
    "Tell me about the Orbital Exoplanets sector",
]
