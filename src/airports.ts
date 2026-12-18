export const airports = {
  CDG: ['Paris', 'France', 49.0097, 2.5479],
  ATH: ['Athens', 'Greece', 37.9364, 23.9445],
  AMS: ['Amsterdam', 'Netherlands', 52.3086, 4.7639],
  BER: ['Berlin', 'Germany', 52.3667, 13.5033],
  MAD: ['Madrid', 'Spain', 40.4722, -3.5608],
  FCO: ['Rome', 'Italy', 41.8003, 12.2389],
  DUB: ['Dublin', 'Ireland', 53.4213, -6.2701],
  LIS: ['Lisbon', 'Portugal', 38.7742, -9.1342],
  VIE: ['Vienna', 'Austria', 48.1103, 16.5697],
  CPH: ['Copenhagen', 'Denmark', 55.6181, 12.6561],
  HEL: ['Helsinki', 'Finland', 60.3172, 24.9633],
  ARN: ['Stockholm', 'Sweden', 59.6519, 17.9186],
} as const

export type Code = keyof typeof airports
export const airportCodes = Object.keys(airports) as Code[]

export function distance(from: Code, to: Code) {
  const [, , lat, lon] = airports[from]
  const [, , endLat, endLon] = airports[to]
  const rad = Math.PI / 180
  const a = Math.sin((endLat - lat) * rad / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(endLat * rad) * Math.sin((endLon - lon) * rad / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export function pair(from: Code, to: Code) {
  return { route: `${airports[from][0]} → ${airports[to][0]}`, km: distance(from, to) }
}

export const routes = [
  pair('CDG', 'ATH'), pair('AMS', 'BER'), pair('MAD', 'FCO'),
  pair('DUB', 'LIS'), pair('VIE', 'CPH'), pair('HEL', 'ARN'),
]
