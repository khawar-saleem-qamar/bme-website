/**
 * Fixed catalog display order for /courses (and matching quiz gallery).
 * These strings are ORDER KEYS only — live display names always come from Firestore.
 * Do not reorder without an explicit product decision; renames must not change this list.
 */
export const ORDERED_COURSES = [
  // Row 1
  "Intro to BME",
  "Human Anatomy",
  "Chemistry of Life",
  "Intro to Biology",
  // Row 2
  "Human physiology",
  "Bio-Mechanics",
  "Biomaterials",
  "Signals and Systems",
  // Row 3
  "BioStatistics",
  "Modelling & Simulation",
  "Instrumentation",
  "Cell and Tissue Engineering",
  // Row 4
  "Therapeutic Devices",
  "Medical Imaging Physics",
  "Device Design",
  "Medical Imaging",
  // Row 5
  "MRI Physics",
  "Rehabilitation Engineering",
  "Prosthetic Devices",
  "Neuro-Engineering",
  // Row 6
  "Bio-Nanotechnology",
  "Clinical Engineering",
];

/** Year tabs on /courses — keys align with ORDERED_COURSES (loose-matched). */
export const YEAR_COURSE_MAP = {
  "year-1": [
    "Intro to BME",
    "Human Anatomy",
    "Chemistry of Life",
    "Intro to Biology",
  ],
  "year-2": [
    "Human Physiology",
    "Bio-Mechanics",
    "Biomaterials",
    "Signals and Systems",
  ],
  "year-3": [
    "Biostatistics",
    "Modelling & Simulation",
    "Instrumentation",
    "Cell and Tissue Engineering",
  ],
  "year-4": [
    "Therapeutic Devices",
    "Medical Imaging Physics",
    "Device Design",
    "Medical Imaging",
    "MRI Physics",
    "Rehabilitation Engineering",
    "Prosthetic Devices",
    "Neuro-Engineering",
    "Bio-Nanotechnology",
    "Clinical Engineering",
  ],
};
