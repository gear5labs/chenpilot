export interface OracleObservation {
  sourceId: string;
  value: number;
  timestamp: number;
}

export interface OracleQuorumConfig {
  minQuorum: number;
  maxDeviationPercent: number;
  maxAgeMs: number;
}

export type OracleQuorumResult =
  | { status: 'success'; medianValue: number; observations: OracleObservation[] }
  | { status: 'failure'; reason: 'QUORUM_NOT_MET' | 'EXCESSIVE_DEVIATION' | 'STALE_DATA'; details?: string };

export function evaluateOracleQuorum(
  observations: OracleObservation[],
  config: OracleQuorumConfig,
  now: number = Date.now()
): OracleQuorumResult {
  if (!observations || observations.length === 0) {
    return { status: 'failure', reason: 'QUORUM_NOT_MET', details: 'No observations provided' };
  }

  const freshObservations = observations.filter(
    (obs) => Number.isFinite(obs.value) && now - obs.timestamp <= config.maxAgeMs
  );

  if (freshObservations.length < config.minQuorum) {
    return { status: 'failure', reason: 'QUORUM_NOT_MET', details: `Fresh observations count ${freshObservations.length} below minimum quorum ${config.minQuorum}` };
  }

  const sortedValues = freshObservations.map((o) => o.value).sort((a, b) => a - b);
  const median =
    sortedValues.length % 2 === 0
      ? (sortedValues[sortedValues.length / 2 - 1] + sortedValues[sortedValues.length / 2]) / 2
      : sortedValues[Math.floor(sortedValues.length / 2)];

  for (const val of sortedValues) {
    if (median === 0) {
      if (Math.abs(val) > 0) {
        return { status: 'failure', reason: 'EXCESSIVE_DEVIATION', details: 'Zero median divergence' };
      }
    } else {
      const deviation = Math.abs((val - median) / median) * 100;
      if (deviation > config.maxDeviationPercent) {
        return { status: 'failure', reason: 'EXCESSIVE_DEVIATION', details: `Observation ${val} deviates by ${deviation.format ? deviation.format() : deviation}% from median ${median}` };
      }
    }
  }

  return {
    status: 'success',
    medianValue: median,
    observations: freshObservations,
  };
}
