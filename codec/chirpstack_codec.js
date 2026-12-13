/**
 * SubakSense ChirpStack v4 Payload Codec (AS923-2)
 * Format Uplink (fPort = 1, 3 byte Big-Endian):
 *   Byte 0..1 (uint16): Tinggi muka air H dalam milimeter (mm)
 *   Byte 2    (uint8) : Persentase kapasitas baterai Li-ion 18650 (0..100%)
 */

/**
 * Decode uplink function (ChirpStack v4 standard).
 *
 * @param {object} input
 * @param {number[]} input.bytes
 * @param {number} input.fPort
 * @param {Record<string, string>} input.variables
 * @returns {{ data: object, warnings: string[], errors: string[] }}
 */
function decodeUplink(input) {
  var bytes = input && input.bytes ? input.bytes : [];
  if (bytes.length < 3) {
    return {
      data: {},
      warnings: [],
      errors: ["Payload harus minimal 3 byte (uint16 h_mm + uint8 battery_pct)"],
    };
  }

  var waterLevelMm = ((bytes[0] & 0xff) << 8) | (bytes[1] & 0xff);
  var waterLevelCm = Number((waterLevelMm / 10.0).toFixed(1));
  var waterLevelM = Number((waterLevelMm / 1000.0).toFixed(3));
  var batteryPct = Math.min(100, Math.max(0, bytes[2] & 0xff));

  return {
    data: {
      water_level_mm: waterLevelMm,
      water_level_cm: waterLevelCm,
      battery_pct: batteryPct,
      h_mm: waterLevelMm,
      h_cm: waterLevelCm,
      h_m: waterLevelM,
    },
    warnings: [],
    errors: [],
  };
}

/**
 * Encode downlink function (ChirpStack v4 standard stub).
 *
 * @param {object} input
 * @returns {{ bytes: number[], fPort?: number, warnings: string[], errors: string[] }}
 */
function encodeDownlink(input) {
  var data = input && input.data ? input.data : {};
  var intervalSec = typeof data.send_interval_s === "number" ? data.send_interval_s : 10;
  var clamped = Math.max(1, Math.min(65535, Math.round(intervalSec)));
  return {
    fPort: 10,
    bytes: [(clamped >> 8) & 0xff, clamped & 0xff],
    warnings: [],
    errors: [],
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { decodeUplink: decodeUplink, encodeDownlink: encodeDownlink };
}
