import { evaluateOracleQuorum, OracleQuorumConfig } from '../oracleQuorum';

describe('Oracle Quorum & Conflict Resolution', () => {
  const config: OracleQuorumConfig = {
    minQuorum: 3,
    maxDeviationPercent: 2.0,
    maxAgeMs: 60000,
  };

  const now = 1000000;

  it('succeeds when all observations are within tolerance and meet quorum', () => {
    const observations = [
      { sourceId: 'src-1', value: 100, timestamp: now - 1000 },
      { sourceId: 'src-2', value: 101, timestamp: now - 2000 },
      { sourceId: 'src-3', value: 99.5, timestamp: now - 500 },
    ];

    const result = evaluateOracleQuorum(observations, config, now);
    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.medianValue).toBe(100);
      expect(result.observations).toHaveLength(3);
    }
  });

  it('fails with QUORUM_NOT_MET when valid fresh observations are insufficient', () => {
    const observations = [
      { sourceId: 'src-1', value: 100, timestamp: now - 1000 },
      { sourceId: 'src-2', value: 101, timestamp: now - 120000 }, // stale
    ];

    const result = evaluateOracleQuorum(observations, config, now);
    expect(result.status).toBe('failure');
    if (result.status === 'failure') {
      expect(result.reason).toBe('QUORUM_NOT_MET');
    }
  });

  it('fails with EXCESSIVE_DEVIATION when source observations disagree beyond tolerance', () => {
    const observations = [
      { sourceId: 'src-1', value: 100, timestamp: now - 1000 },
      { sourceId: 'src-2', value: 101, timestamp: now - 1000 },
      { sourceId: 'src-3', value: 110, timestamp: now - 1000 }, // 10% deviation
    ];

    const result = evaluateOracleQuorum(observations, config, now);
    expect(result.status).toBe('failure');
    if (result.status === 'failure') {
      expect(result.reason).toBe('EXCESSIVE_DEVIATION');
    }
  });
});
